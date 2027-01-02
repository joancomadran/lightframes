/**
 * Re-send a Creator or Film Pack key to the email Polar already has for a paid order.
 * The browser always gets the same answer, so the response does not say who bought.
 * Polar is asked for the customer and paid orders. Resend delivers the key.
 */
import { issueCreatorKey, issueFilmPackKey } from './creatorKey.js'
import { honeypotFilled, isEmail, originAllowed, rateKey } from './guard.js'
import { CREATOR_FROM, CREATOR_REPLY_TO, expectedFilmPackProductId, expectedProductId, orderProductId } from './polarWebhook.js'
import { defaultRecoverStore, recoverHash, takeRecoverSlot, type RecoverStore } from './recoverStore.js'

const MAX_BODY = 2_000
const POLAR_API = 'https://api.polar.sh'
export const RECOVER_EMAIL_LIMIT = 3
export const RECOVER_EMAIL_WINDOW_MS = 24 * 60 * 60_000
export const RECOVER_IP_LIMIT = 10
export const RECOVER_IP_WINDOW_MS = 60 * 60_000

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export type RecoverKeyDeps = {
  fetchImpl?: FetchImpl
  now?: () => number
  env?: Record<string, string | undefined>
  store?: RecoverStore | null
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

function generic(): Response {
  return json(200, { ok: true })
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

async function polarGet(fetchImpl: FetchImpl, token: string, path: string): Promise<unknown> {
  const response = await fetchImpl(`${POLAR_API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) throw new Error('polar')
  return response.json()
}

function itemsOf(payload: unknown): Record<string, unknown>[] {
  const root = asRecord(payload)
  const items = Array.isArray(root?.items) ? root.items : []
  return items.map(asRecord).filter((row): row is Record<string, unknown> => Boolean(row))
}

export function recoverLicenseEmail(
  keys: { kind: 'pro' | 'film'; key: string }[],
  lang: 'en' | 'es',
): { subject: string; text: string; html: string } {
  const lines = keys.map((item) => item.key)
  if (lang === 'es') {
    const subject = 'Tu clave de Lightframes'
    const text = [
      'Pediste recuperar tu clave de Lightframes.',
      '',
      ...lines,
      '',
      'Pégala en el editor o en la página de Creator. La misma clave vale en tus otros dispositivos.',
      '',
      'Si no pediste esto, ignora este correo.',
      '',
      'Lightframes · support@lightframes.si',
    ].join('\n')
    const html = `<p>Pediste recuperar tu clave de Lightframes.</p>${lines
      .map((key) => `<p style="font-family:ui-monospace,Menlo,Consolas,monospace;word-break:break-all;">${escapeHtml(key)}</p>`)
      .join('')}<p>Pégala en el editor o en la página de Creator.</p>`
    return { subject, text, html }
  }
  const subject = 'Your Lightframes key'
  const text = [
    'You asked to recover your Lightframes key.',
    '',
    ...lines,
    '',
    'Paste it in the editor or on the Creator page. The same key works on your other devices.',
    '',
    'If you did not ask for this, ignore this email.',
    '',
    'Lightframes · support@lightframes.si',
  ].join('\n')
  const html = `<p>You asked to recover your Lightframes key.</p>${lines
    .map((key) => `<p style="font-family:ui-monospace,Menlo,Consolas,monospace;word-break:break-all;">${escapeHtml(key)}</p>`)
    .join('')}<p>Paste it in the editor or on the Creator page.</p>`
  return { subject, text, html }
}

async function paidKeys(
  fetchImpl: FetchImpl,
  token: string,
  privateKey: string,
  email: string,
  env: Record<string, string | undefined>,
  now: number,
): Promise<{ kind: 'pro' | 'film'; key: string }[]> {
  const customers = itemsOf(await polarGet(fetchImpl, token, `/v1/customers/?email=${encodeURIComponent(email)}&limit=10`))
  const filmProductId = expectedFilmPackProductId(env)
  const creatorProductId = expectedProductId(env)
  const found: { kind: 'pro' | 'film'; key: string }[] = []
  const seen = new Set<string>()

  for (const customer of customers) {
    const customerId = typeof customer.id === 'string' ? customer.id : ''
    const customerEmail = typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : ''
    if (!customerId || customerEmail !== email) continue
    const orders = itemsOf(
      await polarGet(fetchImpl, token, `/v1/orders/?customer_id=${encodeURIComponent(customerId)}&status=paid&limit=100`),
    )
    for (const order of orders) {
      const orderId = typeof order.id === 'string' ? order.id : ''
      if (!orderId || seen.has(orderId) || order.status !== 'paid') continue
      const productId = orderProductId(order)
      const kind = productId === creatorProductId ? 'pro' : filmProductId && productId === filmProductId ? 'film' : null
      if (!kind) continue
      seen.add(orderId)
      const issue = kind === 'film' ? issueFilmPackKey : issueCreatorKey
      found.push({ kind, key: issue(privateKey, { now, orderId }) })
    }
  }
  return found
}

async function sendRecoverEmail(
  fetchImpl: FetchImpl,
  apiKey: string,
  to: string,
  keys: { kind: 'pro' | 'film'; key: string }[],
  lang: 'en' | 'es',
): Promise<boolean> {
  const email = recoverLicenseEmail(keys, lang)
  const response = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: CREATOR_FROM,
      to: [to],
      reply_to: CREATOR_REPLY_TO,
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
    signal: AbortSignal.timeout(12_000),
  })
  return response.status >= 200 && response.status < 300
}

export async function handleRecoverKey(request: Request, deps: RecoverKeyDeps = {}): Promise<Response> {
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
  if (honeypotFilled(body)) return generic()

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!isEmail(email)) return json(400, { ok: false, error: 'invalid' })
  const lang = body.language === 'es' ? 'es' : 'en'

  const env = deps.env ?? process.env
  const token = env.POLAR_ACCESS_TOKEN?.trim() ?? ''
  const privateKey = env.PRO_PRIVATE_KEY ?? ''
  const resendKey = env.RESEND_API_KEY?.trim() ?? ''
  // A missing Polar token cannot look up the order. The browser still gets the generic answer.
  if (!token || !privateKey.trim() || !resendKey) return generic()

  const store = deps.store === undefined ? await defaultRecoverStore() : deps.store
  if (!store) return generic()

  const now = deps.now?.() ?? Date.now()
  const ipOk = await takeRecoverSlot(store, `recover:ip:${recoverHash(rateKey(request))}`, RECOVER_IP_LIMIT, RECOVER_IP_WINDOW_MS, now)
  if (!ipOk) return generic()

  const emailKey = `recover:email:${recoverHash(email)}`
  const emailBucket = await store.get(emailKey)
  if (emailBucket && emailBucket.exp > now && emailBucket.n >= RECOVER_EMAIL_LIMIT) return generic()

  const fetchImpl = deps.fetchImpl ?? fetch
  let keys: { kind: 'pro' | 'film'; key: string }[] = []
  try {
    keys = await paidKeys(fetchImpl, token, privateKey, email, env, now)
  } catch {
    return generic()
  }
  if (!keys.length) return generic()

  try {
    const sent = await sendRecoverEmail(fetchImpl, resendKey, email, keys, lang)
    if (sent) await takeRecoverSlot(store, emailKey, RECOVER_EMAIL_LIMIT, RECOVER_EMAIL_WINDOW_MS, now)
  } catch {
    // The browser still gets the generic answer.
  }
  return generic()
}
