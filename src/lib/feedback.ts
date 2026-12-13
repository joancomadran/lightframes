import type { Lang } from '../site/i18n'
import type { FeedbackSource } from './analytics'
import { trackFeedbackOpened, trackFeedbackSent } from './analytics'

/** Set once the post-export question has been asked, answered or not. It is asked only once. */
export const FEEDBACK_ASKED_KEY = 'lightframes:feedback-asked'

/** The question replaces the thank-you modal from this many successful exports on. */
export const FEEDBACK_AFTER_EXPORTS = 3

export const FEEDBACK_MAX_LENGTH = 2_000

export type KeyValueStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/** Where storage cannot be written, the question is asked at most once per page load. */
let askedWithoutStorage = false

export function feedbackAsked(store: KeyValueStore | null = browserStore()): boolean {
  if (askedWithoutStorage) return true
  try {
    return store?.getItem(FEEDBACK_ASKED_KEY) === '1'
  } catch {
    return false
  }
}

export function shouldAskFeedback(exports: number, store: KeyValueStore | null = browserStore()): boolean {
  return exports >= FEEDBACK_AFTER_EXPORTS && !feedbackAsked(store)
}

export function markFeedbackAsked(store: KeyValueStore | null = browserStore()): void {
  askedWithoutStorage = true
  try {
    store?.setItem(FEEDBACK_ASKED_KEY, '1')
  } catch {
    // Private mode can block storage. The page-load flag still stops a second ask.
  }
}

/** @internal */
export function resetFeedbackForTests(): void {
  askedWithoutStorage = false
}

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
