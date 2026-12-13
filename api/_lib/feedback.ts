/**
 * "What's missing?" answers from the editor, sent to the maintainer as a plain-text email through Resend.
 * Env: RESEND_API_KEY and FEEDBACK_TO. FEEDBACK_FROM is optional: without a verified domain,
 * Resend's onboarding sender only delivers to the Resend account's own address.
 * Nothing is stored here. The IP used for rate limiting stays in memory for this process.
 */
import { createRateLimiter, honeypotFilled, isEmail, originAllowed, rateKey } from './guard.js'

const MAX_BODY = 6_000
export const FEEDBACK_MAX_LENGTH = 2_000
const DEFAULT_FROM = 'Lightframes <onboarding@resend.dev>'
const limiter = createRateLimiter(3, 60_000)

export type FeedbackError = 'invalid' | 'unavailable' | 'rate' | 'failed'
export type FeedbackBody = { ok: true } | { ok: false; error: FeedbackError }

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export type Feedback = {
  message: string
  email?: string
  source: 'link' | 'export'
  language: 'en' | 'es'
  device: 'phone' | 'desktop'
  version: string
  /** What the visitor uses Lightframes for, from the post-export question. */
  use?: Use
}

const USES = {
  hobby: 'own photos, as a hobby',
  pro: 'photography work (shoots, clients)',
  social: 'content for social media or a brand',
  learning: 'learning photography',
} as const
type Use = keyof typeof USES

export function resetFeedbackForTests(): void {
  limiter.reset()
}

export function feedbackConfig(env: Record<string, string | undefined> = process.env): {
  apiKey: string
  to: string
  from: string
} | null {
  const apiKey = env.RESEND_API_KEY?.trim() ?? ''
  const to = env.FEEDBACK_TO?.trim() ?? ''
  const from = env.FEEDBACK_FROM?.trim() || DEFAULT_FROM
  if (!apiKey || !isEmail(to)) return null
  return { apiKey, to, from }
}

function json(status: number, body: FeedbackBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

export function readFeedback(value: unknown): Feedback | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const message = typeof record.message === 'string' ? record.message.trim() : ''
  if (!message || message.length > FEEDBACK_MAX_LENGTH) return null
  const rawEmail = typeof record.email === 'string' ? record.email.trim().toLowerCase() : ''
  if (rawEmail && !isEmail(rawEmail)) return null
  const source = record.source === 'export' ? 'export' : record.source === 'link' ? 'link' : null
  const language = record.language === 'es' ? 'es' : record.language === 'en' ? 'en' : null
  if (!source || !language) return null
  const device = record.device === 'phone' ? 'phone' : 'desktop'
  const version =
    typeof record.version === 'string' && /^[\w.+· -]{1,40}$/.test(record.version) ? record.version : 'unknown'
  const feedback: Feedback = { message, source, language, device, version }
  if (rawEmail) feedback.email = rawEmail
  if (typeof record.use === 'string' && Object.hasOwn(USES, record.use)) feedback.use = record.use as Use
  return feedback
}

/** Plain text only, so nothing the visitor typed is ever read as HTML. */
export function feedbackEmail(feedback: Feedback): { subject: string; text: string } {
  const where = feedback.source === 'export' ? 'after export' : 'editor link'
  const firstLine = feedback.message.split('\n')[0].slice(0, 60)
  return {
    subject: `Lightframes feedback (${where}, ${feedback.language}): ${firstLine}`,
    text: [
      feedback.message,
      '',
      '—',
      `Where: ${where}`,
      `Uses Lightframes for: ${feedback.use ? USES[feedback.use] : 'not answered'}`,
      `Language: ${feedback.language}`,
      `Device: ${feedback.device}`,
      `Version: ${feedback.version}`,
      `Reply to: ${feedback.email ?? 'no email left'}`,
    ].join('\n'),
  }
}

export async function handleFeedback(
  request: Request,
  deps: { fetchImpl?: FetchImpl; now?: () => number; env?: Record<string, string | undefined> } = {},
): Promise<Response> {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'invalid' })
  if (!originAllowed(request)) return json(403, { ok: false, error: 'invalid' })

  let text = ''
  try {
    text = await request.text()
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  if (text.length > MAX_BODY) return json(400, { ok: false, error: 'invalid' })

  const now = deps.now?.() ?? Date.now()
  if (limiter.limited(rateKey(request), now)) return json(429, { ok: false, error: 'rate' })

  const type = request.headers.get('content-type') ?? ''
  if (!type.includes('application/json')) return json(400, { ok: false, error: 'invalid' })

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  if (honeypotFilled(parsed)) return json(200, { ok: true })
  const feedback = readFeedback(parsed)
  if (!feedback) return json(400, { ok: false, error: 'invalid' })

  const config = feedbackConfig(deps.env)
  if (!config) return json(503, { ok: false, error: 'unavailable' })

  const { subject, text: body } = feedbackEmail(feedback)
  try {
    const response = await (deps.fetchImpl ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [config.to],
        subject,
        text: body,
        ...(feedback.email ? { reply_to: feedback.email } : {}),
      }),
      signal: AbortSignal.timeout(12_000),
    })
    if (response.status < 200 || response.status >= 300) return json(502, { ok: false, error: 'failed' })
    return json(200, { ok: true })
  } catch {
    return json(502, { ok: false, error: 'failed' })
  }
}
