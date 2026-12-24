import type { Lang } from '../site/i18n'
import type { FeedbackSource } from './analytics'
import { trackFeedbackOpened, trackFeedbackSent } from './analytics'
import type { CloudAiChoice, CloudPlanChoice, ReferralSource, SurveyUse, WhyChoice } from './survey'

export const FEEDBACK_MAX_LENGTH = 2_000

const listeners = new Set<() => void>()

export function subscribeFeedbackOpen(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Opens the "What's missing?" dialog from any link in the editor. */
export function openFeedback(): void {
  trackFeedbackOpened('link')
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A UI subscriber must not break the click.
    }
  }
}

export type FeedbackResult = 'ok' | 'invalid' | 'rate' | 'unavailable' | 'failed'

export type FeedbackInput = {
  message: string
  email: string
  source: FeedbackSource
  language: Lang
  device: 'phone' | 'desktop'
  version: string
  /** The "What do you use Lightframes for?" answer, if one was given. */
  use?: SurveyUse
  /** The "How did you hear about us?" answer, if one was given. */
  referral?: ReferralSource
  /** Optional thank-you answers, if given. */
  why?: WhyChoice
  cloudAi?: CloudAiChoice
  cloudPlan?: CloudPlanChoice
  /** Hidden honeypot. People leave it empty. */
  company_website: string
}

export async function sendFeedback(
  input: FeedbackInput,
  fetchImpl: typeof fetch = fetch,
): Promise<FeedbackResult> {
  const message = input.message.trim()
  if (!message || message.length > FEEDBACK_MAX_LENGTH) return 'invalid'
  let response: Response
  try {
    response = await fetchImpl('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, message, email: input.email.trim() }),
    })
  } catch {
    return 'failed'
  }
  if (response.ok) {
    trackFeedbackSent(input.source)
    return 'ok'
  }
  if (response.status === 429) return 'rate'
  if (response.status === 503) return 'unavailable'
  if (response.status === 400) return 'invalid'
  return 'failed'
}
