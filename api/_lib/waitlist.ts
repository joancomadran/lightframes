/**
 * Creator waitlist. Stores an email, plan choice and language on a Resend contact.
 * Audiences are deprecated: the current API uses segments (`POST /contacts` plus `segments`).
 * Set `RESEND_API_KEY` and `RESEND_SEGMENT_ID`. `RESEND_AUDIENCE_ID` is not read.
 * The IP used for rate limiting stays in memory for this process and is never sent to Resend.
 */

import { createRateLimiter, honeypotFilled, isEmail, originAllowed, rateKey } from './guard.js'

const MAX_BODY = 4_000
const limiter = createRateLimiter(5, 60_000)
let propertiesReady = false

export type WaitlistError = 'invalid' | 'unavailable' | 'rate' | 'failed'

export type WaitlistBody = { ok: true } | { ok: false; error: WaitlistError }

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export function resetWaitlistForTests(): void {
  limiter.reset()
  propertiesReady = false
}

export function waitlistConfig(env: Record<string, string | undefined> = process.env): {
  apiKey: string
  segmentId: string
} | null {
  const apiKey = env.RESEND_API_KEY?.trim() ?? ''
  const segmentId = env.RESEND_SEGMENT_ID?.trim() ?? ''
  if (!apiKey || !segmentId) return null
  return { apiKey, segmentId }
}

function json(status: number, body: WaitlistBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/** Kept as an export: the waitlist tests and older imports use this name. */
export function isWaitlistEmail(value: string): boolean {
  return isEmail(value)
}

type Signup = {
  email: string
  /** `once`: the one-time price. `monthly` and `yearly` come from pages cached before it. */
  plan: 'once' | 'monthly' | 'yearly'
  language: 'en' | 'es'
}

function readSignup(value: unknown): Signup | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const email = typeof record.email === 'string' ? record.email.trim().toLowerCase() : ''
  const plan = record.plan === 'once' || record.plan === 'monthly' || record.plan === 'yearly' ? record.plan : null
  const language = record.language === 'es' ? 'es' : record.language === 'en' ? 'en' : null
  if (!plan || !language || record.consent !== true || !isWaitlistEmail(email)) return null
  return { email, plan, language }
}

type ResendResult = { status: number; message: string }

async function callResend(
  fetchImpl: FetchImpl,
  apiKey: string,
  path: string,
  method: string,
  body?: Record<string, unknown>,
): Promise<ResendResult> {
  const response = await fetchImpl(`https://api.resend.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12_000),
  })
  let message = ''
  try {
    const payload = (await response.json()) as { message?: unknown }
    if (typeof payload?.message === 'string') message = payload.message
  } catch {
    message = ''
  }
  return { status: response.status, message }
}

function alreadyExists(result: ResendResult): boolean {
  return result.status === 409 || /already exists/i.test(result.message)
}

async function ensureProperties(fetchImpl: FetchImpl, apiKey: string): Promise<'ok' | 'auth'> {
  if (propertiesReady) return 'ok'
  for (const key of ['plan', 'language']) {
    const result = await callResend(fetchImpl, apiKey, '/contact-properties', 'POST', { key, type: 'string' })
    if (result.status === 401 || result.status === 403) return 'auth'
    if (result.status >= 500) return 'ok'
  }
  propertiesReady = true
  return 'ok'
}

function contactPayload(signup: Signup, segmentId: string, withProperties: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    email: signup.email,
    unsubscribed: false,
    segments: [{ id: segmentId }],
  }
  if (withProperties) {
    payload.properties = { plan: signup.plan, language: signup.language }
  }
  return payload
}

async function storeContact(
  fetchImpl: FetchImpl,
  apiKey: string,
  segmentId: string,
  signup: Signup,
): Promise<boolean> {
  const ready = await ensureProperties(fetchImpl, apiKey)
  if (ready === 'auth') return false

  let created = await callResend(fetchImpl, apiKey, '/contacts', 'POST', contactPayload(signup, segmentId, true))
  if (!created.status || created.status >= 500) return false
  if (created.status === 401 || created.status === 403) return false
  if (!alreadyExists(created) && created.status >= 400 && /property/i.test(created.message)) {
    created = await callResend(fetchImpl, apiKey, '/contacts', 'POST', contactPayload(signup, segmentId, false))
  }
  if (created.status >= 200 && created.status < 300) return true
  if (!alreadyExists(created)) return false

  const emailPath = `/contacts/${encodeURIComponent(signup.email)}`
  const updated = await callResend(fetchImpl, apiKey, emailPath, 'PATCH', {
    properties: { plan: signup.plan, language: signup.language },
  })
  if (updated.status < 200 || updated.status >= 300) return false
  const segment = await callResend(
    fetchImpl,
    apiKey,
    `${emailPath}/segments/${encodeURIComponent(segmentId)}`,
    'POST',
  )
  return (segment.status >= 200 && segment.status < 300) || alreadyExists(segment)
}

export async function handleWaitlist(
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
  const signup = readSignup(parsed)
  if (!signup) return json(400, { ok: false, error: 'invalid' })

  const config = waitlistConfig(deps.env)
  if (!config) return json(503, { ok: false, error: 'unavailable' })

  try {
    const stored = await storeContact(deps.fetchImpl ?? fetch, config.apiKey, config.segmentId, signup)
    if (!stored) return json(502, { ok: false, error: 'failed' })
    return json(200, { ok: true })
  } catch {
    return json(502, { ok: false, error: 'failed' })
  }
}
