/**
 * Optional welcome signup: store the email in Resend, issue a welcome pack key,
 * create a one-use 5 EUR Creator discount when Polar allows it, and schedule
 * the follow-up emails. Photos never enter this route.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { issueWelcomeKey } from './creatorKey.js'
import { honeypotFilled, isEmail, originAllowed, rateKey } from './guard.js'
import { CREATOR_FROM, CREATOR_PRODUCT_ID, CREATOR_REPLY_TO } from './polarWebhook.js'
import {
  RECOVER_EMAIL_LIMIT,
  RECOVER_EMAIL_WINDOW_MS,
  RECOVER_IP_LIMIT,
  RECOVER_IP_WINDOW_MS,
} from './recoverKey.js'
import { defaultRecoverStore, recoverHash, takeRecoverSlot, type RecoverStore } from './recoverStore.js'
import {
  polarWelcomeDiscountBody,
  welcomeDay0Email,
  welcomeDay3Email,
  welcomeDay6Email,
  WELCOME_DISCOUNT_DAYS,
  type WelcomeLang,
} from './welcomeEmails.js'
import { defaultWelcomeStore, welcomeScheduleKey, type WelcomeScheduleStore } from './welcomeStore.js'

const MAX_BODY = 2_000
const POLAR_API = 'https://api.polar.sh'
const RESEND_API = 'https://api.resend.com'
const SITE = 'https://www.lightframes.si'
const DAY_MS = 24 * 60 * 60_000

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export type SubscribeDeps = {
  fetchImpl?: FetchImpl
  now?: () => number
  env?: Record<string, string | undefined>
  store?: RecoverStore | null
  scheduleStore?: WelcomeScheduleStore | null
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function consentGiven(body: Record<string, unknown>): boolean {
  return body.consent === true || body.consent === 'true' || body.consent === 'on'
}

function discountCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(8)
  let out = 'LF'
  for (const byte of bytes) out += alphabet[byte % alphabet.length]
  return out
}

export function unsubscribeToken(email: string, secret: string): string {
  return createHmac('sha256', secret).update(`welcome-unsub:${email}`).digest('base64url')
}

export function unsubscribeUrl(email: string, secret: string, lang: WelcomeLang): string {
  const url = new URL(`${SITE}/api/welcome-unsubscribe`)
  url.searchParams.set('email', email)
  url.searchParams.set('token', unsubscribeToken(email, secret))
  url.searchParams.set('lang', lang)
  return url.toString()
}

function tokenMatches(email: string, token: string, secret: string): boolean {
  const expected = unsubscribeToken(email, secret)
  const a = Buffer.from(expected)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

function checkoutUrl(lang: WelcomeLang, code: string | null): string {
  const path = lang === 'es' ? '/es/creator' : '/creator'
  const url = new URL(`${SITE}${path}`)
  if (code) url.searchParams.set('discount_code', code)
  return url.toString()
}

async function resendJson(
  fetchImpl: FetchImpl,
  apiKey: string,
  path: string,
  method: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const response = await fetchImpl(`${RESEND_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  })
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  return { ok: response.status >= 200 && response.status < 300, status: response.status, data }
}

async function addWelcomeContact(
  fetchImpl: FetchImpl,
  apiKey: string,
  email: string,
  segmentId: string,
): Promise<void> {
  const created = await resendJson(fetchImpl, apiKey, '/contacts', 'POST', {
    email,
    unsubscribed: false,
    segments: [{ id: segmentId }],
  })
  if (created.ok) return
  await resendJson(fetchImpl, apiKey, `/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segmentId)}`, 'POST')
}

async function createPolarDiscount(
  fetchImpl: FetchImpl,
  token: string,
  code: string,
  endsAt: string,
): Promise<boolean> {
  const response = await fetchImpl(`${POLAR_API}/v1/discounts/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(polarWelcomeDiscountBody({ code, endsAt })),
    signal: AbortSignal.timeout(12_000),
  })
  return response.status >= 200 && response.status < 300
}

function mailHeaders(unsubUrl: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

async function sendWelcomeMail(
  fetchImpl: FetchImpl,
  apiKey: string,
  to: string,
  mail: { subject: string; text: string; html: string },
  unsubUrl: string,
  scheduledAt?: string,
): Promise<string | null> {
  const payload: Record<string, unknown> = {
    from: CREATOR_FROM,
    to: [to],
    reply_to: CREATOR_REPLY_TO,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    headers: mailHeaders(unsubUrl),
  }
  if (scheduledAt) payload.scheduled_at = scheduledAt
  const sent = await resendJson(fetchImpl, apiKey, '/emails', 'POST', payload)
  if (!sent.ok) return null
  const id = asRecord(sent.data)?.id
  return typeof id === 'string' ? id : null
}

export async function handleSubscribe(request: Request, deps: SubscribeDeps = {}): Promise<Response> {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'method' })
  if (!originAllowed(request)) return json(403, { ok: false, error: 'origin' })

  let raw = ''
  try {
    raw = await request.text()
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  if (raw.length > MAX_BODY) return json(400, { ok: false, error: 'invalid' })

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  const body = asRecord(parsed)
  if (!body) return json(400, { ok: false, error: 'invalid' })
  if (honeypotFilled(body)) return json(200, { ok: true })

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!isEmail(email)) return json(400, { ok: false, error: 'invalid' })
  if (!consentGiven(body)) return json(400, { ok: false, error: 'consent' })
  const lang: WelcomeLang = body.language === 'es' ? 'es' : 'en'

  const env = deps.env ?? process.env
  const privateKey = env.PRO_PRIVATE_KEY ?? ''
  const resendKey = env.RESEND_API_KEY?.trim() ?? ''
  const segmentId = env.RESEND_WELCOME_SEGMENT_ID?.trim() ?? ''
  const discountToken = env.POLAR_DISCOUNT_TOKEN?.trim() ?? ''
  if (!privateKey.trim() || !resendKey) return json(503, { ok: false, error: 'unavailable' })

  const store = deps.store === undefined ? await defaultRecoverStore() : deps.store
  if (!store) return json(503, { ok: false, error: 'unavailable' })

  const now = deps.now?.() ?? Date.now()
  const ipOk = await takeRecoverSlot(store, `subscribe:ip:${recoverHash(rateKey(request))}`, RECOVER_IP_LIMIT, RECOVER_IP_WINDOW_MS, now)
  if (!ipOk) return json(429, { ok: false, error: 'rate' })
  const emailOk = await takeRecoverSlot(store, `subscribe:email:${recoverHash(email)}`, RECOVER_EMAIL_LIMIT, RECOVER_EMAIL_WINDOW_MS, now)
  if (!emailOk) return json(429, { ok: false, error: 'rate' })

  const fetchImpl = deps.fetchImpl ?? fetch
  const key = issueWelcomeKey(privateKey, { now, orderId: email })
  const expiresAt = new Date(now + WELCOME_DISCOUNT_DAYS * DAY_MS).toISOString()
  let code: string | null = null
  if (discountToken) {
    const candidate = discountCode()
    try {
      if (await createPolarDiscount(fetchImpl, discountToken, candidate, expiresAt)) code = candidate
    } catch {
      code = null
    }
  }

  if (segmentId) {
    try {
      await addWelcomeContact(fetchImpl, resendKey, email, segmentId)
    } catch {
      // The pack key still goes back to this browser.
    }
  }

  const secret = privateKey
  const unsub = unsubscribeUrl(email, secret, lang)
  const pay = checkoutUrl(lang, code)
  const ids: string[] = []
  try {
    const day0 = await sendWelcomeMail(
      fetchImpl,
      resendKey,
      email,
      welcomeDay0Email({
        lang,
        key,
        discountCode: code,
        expiresAt: code ? expiresAt : null,
        checkoutUrl: pay,
        unsubUrl: unsub,
      }),
      unsub,
    )
    if (day0) ids.push(day0)
    const day3At = new Date(now + 3 * DAY_MS).toISOString()
    const day3 = await sendWelcomeMail(fetchImpl, resendKey, email, welcomeDay3Email({ lang, unsubUrl: unsub }), unsub, day3At)
    if (day3) ids.push(day3)
    if (code) {
      const day6At = new Date(now + 6 * DAY_MS).toISOString()
      const day6 = await sendWelcomeMail(
        fetchImpl,
        resendKey,
        email,
        welcomeDay6Email({ lang, discountCode: code, expiresAt, checkoutUrl: pay, unsubUrl: unsub }),
        unsub,
        day6At,
      )
      if (day6) ids.push(day6)
    }
  } catch {
    // Browser activation still proceeds.
  }

  const scheduleStore = deps.scheduleStore === undefined ? await defaultWelcomeStore() : deps.scheduleStore
  if (scheduleStore && ids.length) {
    try {
      await scheduleStore.set(welcomeScheduleKey(email), ids, 8 * 24 * 60 * 60)
    } catch {
      // Unsubscribe can still mark the contact.
    }
  }

  return json(200, {
    ok: true,
    key,
    discountCode: code,
    expiresAt: code ? expiresAt : null,
  })
}

function htmlPage(lang: WelcomeLang, title: string, body: string): Response {
  return new Response(
    `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:Georgia,serif;max-width:36rem;margin:3rem auto;padding:0 1rem;line-height:1.5"><h1>${title}</h1><p>${body}</p></body></html>`,
    { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  )
}

async function cancelScheduled(
  fetchImpl: FetchImpl,
  apiKey: string,
  ids: string[],
): Promise<void> {
  for (const id of ids) {
    try {
      await fetchImpl(`${RESEND_API}/emails/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(12_000),
      })
    } catch {
      // Keep going through the rest of the sequence.
    }
  }
}

export async function handleWelcomeUnsubscribe(request: Request, deps: SubscribeDeps = {}): Promise<Response> {
  const url = new URL(request.url)
  const email = (url.searchParams.get('email') ?? '').trim().toLowerCase()
  const token = url.searchParams.get('token') ?? ''
  const lang: WelcomeLang = url.searchParams.get('lang') === 'es' ? 'es' : 'en'
  const env = deps.env ?? process.env
  const secret = env.PRO_PRIVATE_KEY ?? ''
  const resendKey = env.RESEND_API_KEY?.trim() ?? ''
  const segmentId = env.RESEND_WELCOME_SEGMENT_ID?.trim() ?? ''

  const failTitle = lang === 'es' ? 'No se pudo dar de baja' : 'Could not unsubscribe'
  const failBody = lang === 'es'
    ? 'El enlace no es válido. Responde al correo si necesitas ayuda.'
    : 'This link is not valid. Reply to the email if you need help.'
  if (!isEmail(email) || !secret || !tokenMatches(email, token, secret)) {
    if (request.method === 'POST') return new Response(null, { status: 400 })
    return htmlPage(lang, failTitle, failBody)
  }

  const fetchImpl = deps.fetchImpl ?? fetch
  if (resendKey) {
    try {
      await resendJson(fetchImpl, resendKey, `/contacts/${encodeURIComponent(email)}`, 'PATCH', { unsubscribed: true })
      if (segmentId) {
        await resendJson(
          fetchImpl,
          resendKey,
          `/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segmentId)}`,
          'DELETE',
        )
      }
    } catch {
      // Still try to cancel scheduled mail.
    }
    const scheduleStore = deps.scheduleStore === undefined ? await defaultWelcomeStore() : deps.scheduleStore
    if (scheduleStore) {
      const ids = (await scheduleStore.get(welcomeScheduleKey(email))) ?? []
      await cancelScheduled(fetchImpl, resendKey, ids)
    }
  }

  if (request.method === 'POST') return new Response(null, { status: 200 })
  const title = lang === 'es' ? 'Baja confirmada' : 'Unsubscribed'
  const body = lang === 'es'
    ? 'No te enviaremos más correos de esta lista. Tus fotos siguen sin salir de tu dispositivo.'
    : 'We will not send more emails from this list. Your photos still never leave your device.'
  return htmlPage(lang, title, body)
}

export { CREATOR_PRODUCT_ID }
