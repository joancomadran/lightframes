/**
 * Polar webhook: verify Standard Webhooks signatures and, on order.paid for
 * Lightframes Creator, email an Ed25519 license key through Resend.
 *
 * Polar secrets:
 * - Generated on or after 8 September 2026: Standard Webhooks (`whsec_` + base64).
 * - Older Polar secrets, and secrets the merchant set: HMAC key is the UTF-8
 *   bytes of the full secret string.
 * - Some Polar docs also mention `polar_whs_`. Both prefixes are accepted.
 * Verification tries the Standard Webhooks key and the legacy Polar key.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { issueCreatorKey, issueFilmPackKey } from './creatorKey.js'

export const CREATOR_PRODUCT_ID = '2df54b9f-05f6-40fb-b642-a0641e6627e5'
/**
 * Polar product id for the Film Pack.
 * TODO: paste the Polar product id here after it is created, or set POLAR_FILM_PACK_PRODUCT_ID.
 * An empty value means Film Pack orders are ignored until the product exists.
 */
export const FILM_PACK_PRODUCT_ID = ''
export const CREATOR_FROM = 'Lightframes <support@lightframes.si>'
export const CREATOR_REPLY_TO = 'support@lightframes.si'
const TOLERANCE_SEC = 5 * 60
const MAX_BODY = 256_000

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export type PolarWebhookDeps = {
  fetchImpl?: FetchImpl
  now?: () => number
  env?: Record<string, string | undefined>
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

function decodeBase64(value: string): Buffer | null {
  if (!value || /[^A-Za-z0-9+/=]/.test(value)) return null
  try {
    const decoded = Buffer.from(value, 'base64')
    return decoded.length ? decoded : null
  } catch {
    return null
  }
}

/** Candidate HMAC keys for a Polar / Standard Webhooks secret. */
export function polarWebhookKeys(secret: string): Buffer[] {
  const trimmed = secret.trim()
  if (!trimmed) return []
  const keys: Buffer[] = []
  const seen = new Set<string>()
  const add = (key: Buffer) => {
    const id = key.toString('hex')
    if (!key.length || seen.has(id)) return
    seen.add(id)
    keys.push(key)
  }

  for (const prefix of ['whsec_', 'polar_whs_']) {
    if (trimmed.startsWith(prefix)) {
      const decoded = decodeBase64(trimmed.slice(prefix.length))
      if (decoded) add(decoded)
    }
  }
  add(Buffer.from(trimmed, 'utf8'))
  return keys
}

function signaturesFromHeader(header: string): Buffer[] {
  return header
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const comma = part.indexOf(',')
      if (comma < 0) return []
      const version = part.slice(0, comma)
      const value = part.slice(comma + 1)
      if (version !== 'v1' || !value) return []
      const decoded = decodeBase64(value)
      return decoded ? [decoded] : []
    })
}

function equalBytes(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export type VerifyFailure = 'missing' | 'invalid' | 'expired'

export function verifyPolarWebhook(opts: {
  body: string
  id: string | null
  timestamp: string | null
  signature: string | null
  secret: string
  nowMs: number
}): { ok: true } | { ok: false; reason: VerifyFailure } {
  const { body, id, timestamp, signature, secret, nowMs } = opts
  if (!id || !timestamp || !signature || !secret.trim()) return { ok: false, reason: 'missing' }
  if (!/^[0-9]+$/.test(timestamp)) return { ok: false, reason: 'invalid' }
  const ts = Number(timestamp)
  if (!Number.isFinite(ts)) return { ok: false, reason: 'invalid' }
  const nowSec = Math.floor(nowMs / 1000)
  if (Math.abs(nowSec - ts) > TOLERANCE_SEC) return { ok: false, reason: 'expired' }

  const expected = signaturesFromHeader(signature)
  if (!expected.length) return { ok: false, reason: 'invalid' }

  const signed = `${id}.${timestamp}.${body}`
  for (const key of polarWebhookKeys(secret)) {
    const digest = createHmac('sha256', key).update(signed, 'utf8').digest()
    if (expected.some((candidate) => equalBytes(digest, candidate))) return { ok: true }
  }
  return { ok: false, reason: 'invalid' }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function readEmail(value: unknown): string {
  const record = asRecord(value)
  return typeof record?.email === 'string' ? record.email.trim() : ''
}

export function customerEmail(data: Record<string, unknown>): string {
  return readEmail(data.customer) || readEmail(data.user)
}

export function orderProductId(data: Record<string, unknown>): string {
  if (typeof data.product_id === 'string' && data.product_id) return data.product_id
  const product = asRecord(data.product)
  if (typeof product?.id === 'string' && product.id) return product.id
  const items = Array.isArray(data.items) ? data.items : []
  for (const item of items) {
    const row = asRecord(item)
    if (typeof row?.product_id === 'string' && row.product_id) return row.product_id
    const nested = asRecord(row?.product)
    if (typeof nested?.id === 'string' && nested.id) return nested.id
  }
  return ''
}

export function expectedProductId(env: Record<string, string | undefined> = process.env): string {
  return env.POLAR_PRODUCT_ID?.trim() || CREATOR_PRODUCT_ID
}

export function expectedFilmPackProductId(env: Record<string, string | undefined> = process.env): string {
  return env.POLAR_FILM_PACK_PRODUCT_ID?.trim() || FILM_PACK_PRODUCT_ID
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function creatorLicenseEmail(key: string): { subject: string; text: string; html: string } {
  const safeKey = escapeHtml(key)
  const subject = 'Your Lightframes Creator key'
  const text = [
    'Thank you for buying Lightframes Creator.',
    '',
    'Your license key:',
    key,
    '',
    'Activate it:',
    '1. Open https://www.lightframes.si/creator (or https://www.lightframes.si/es/creator).',
    '2. Paste the key into "Activate Creator" and confirm.',
    '3. Or open the editor, choose Unlock Creator, and paste the same key.',
    '',
    'The same key works on your computer, phone and tablet. There is no account.',
    'Original photos stay on your device. The key is checked in your browser and is not sent to us.',
    '',
    'If you did not buy Creator, reply to this email.',
    '',
    '---',
    '',
    'Gracias por comprar Lightframes Creator.',
    '',
    'Tu clave de licencia:',
    key,
    '',
    'Para activarla:',
    '1. Abre https://www.lightframes.si/es/creator (o https://www.lightframes.si/creator).',
    '2. Pega la clave en "Activar Creator" y confirma.',
    '3. O abre el editor, elige Desbloquear Creator y pega la misma clave.',
    '',
    'La misma clave vale en el ordenador, el móvil y la tableta. No hay cuenta.',
    'Las fotos originales se quedan en tu dispositivo. La clave se comprueba en tu navegador y no se nos envía.',
    '',
    'Si no has comprado Creator, responde a este correo.',
    '',
    'Lightframes · support@lightframes.si',
  ].join('\n')

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f3ee;font-family:Figtree,Segoe UI,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;">Your Lightframes Creator key is ready to paste.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3ee;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e7df;">
            <tr>
              <td style="background:#141a12;padding:20px 32px;">
                <span style="color:#c8f560;font-size:18px;font-weight:700;letter-spacing:-0.01em;">Lightframes</span>
                <span style="color:#8f9c90;font-size:13px;padding-left:8px;">Creator</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px;color:#141a12;font-size:16px;line-height:1.55;">
                <p style="margin:0 0 12px;font-size:20px;font-weight:700;">Thank you for buying Creator.</p>
                <p style="margin:0 0 18px;">Paste this key on the Creator page or in the editor. It unlocks AI upscale 4×, AI on whole batches and full-size noise reduction. There is no account.</p>
                <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5c675d;">Your license key</p>
                <p style="margin:0 0 20px;padding:14px 16px;border-radius:10px;background:#f7f9f4;border:1px solid #e3e7df;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;word-break:break-all;">${safeKey}</p>
                <ol style="margin:0 0 20px;padding-left:20px;">
                  <li style="margin:0 0 8px;">Open <a href="https://www.lightframes.si/creator" style="color:#141a12;">lightframes.si/creator</a> and paste the key into Activate Creator.</li>
                  <li style="margin:0 0 8px;">Or open the editor, choose Unlock Creator, and paste the same key.</li>
                  <li>The same key works on your computer, phone and tablet.</li>
                </ol>
                <p style="margin:0 0 18px;">Original photos stay on your device. The key is checked in your browser and is not sent to us.</p>
                <p style="margin:0 0 8px;font-size:20px;font-weight:700;">Gracias por comprar Creator.</p>
                <p style="margin:0 0 18px;">Pega esta clave en la página de Creator o en el editor. Desbloquea ampliar con IA a 4×, IA en lotes enteros y reducción de ruido a tamaño completo. No hay cuenta.</p>
                <ol style="margin:0 0 8px;padding-left:20px;">
                  <li style="margin:0 0 8px;">Abre <a href="https://www.lightframes.si/es/creator" style="color:#141a12;">lightframes.si/es/creator</a> y pega la clave en Activar Creator.</li>
                  <li style="margin:0 0 8px;">O abre el editor, elige Desbloquear Creator y pega la misma clave.</li>
                  <li>La misma clave vale en el ordenador, el móvil y la tableta.</li>
                </ol>
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0;color:#5c675d;font-size:12px;">Lightframes · <a href="mailto:support@lightframes.si" style="color:#5c675d;">support@lightframes.si</a></p>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject, text, html }
}

export function filmPackLicenseEmail(key: string): { subject: string; text: string; html: string } {
  const subject = 'Your Lightframes Film Pack key'
  const safeKey = escapeHtml(key)
  const text = [
    'Thank you for buying the Lightframes Film Pack.',
    '',
    'Your license key:',
    key,
    '',
    'To activate it:',
    '1. Open https://www.lightframes.si/editor (or https://www.lightframes.si/es/editor).',
    '2. Open Presets, click a Film Pack look, and paste the key.',
    '3. The same key works on your computer, phone and tablet. There is no account.',
    '',
    'Creator keys also unlock the Film Pack. Original photos stay on your device.',
    '',
    'If you did not buy the Film Pack, reply to this email.',
    '',
    '---',
    '',
    'Gracias por comprar el Pack Film de Lightframes.',
    '',
    'Tu clave de licencia:',
    key,
    '',
    'Para activarla:',
    '1. Abre https://www.lightframes.si/es/editor (o https://www.lightframes.si/editor).',
    '2. Abre Presets, pulsa un look del Pack Film y pega la clave.',
    '3. La misma clave vale en el ordenador, el móvil y la tableta. No hay cuenta.',
    '',
    'Las claves de Creator también desbloquean el Pack Film. Las fotos originales se quedan en tu dispositivo.',
    '',
    'Si no has comprado el Pack Film, responde a este correo.',
    '',
    'Lightframes · support@lightframes.si',
  ].join('\n')

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f3ee;font-family:Figtree,Segoe UI,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3ee;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e7df;">
            <tr>
              <td style="background:#141a12;padding:20px 32px;">
                <span style="color:#c8f560;font-size:18px;font-weight:700;">Lightframes</span>
                <span style="color:#8f9c90;font-size:13px;padding-left:8px;">Film Pack</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px;color:#141a12;font-size:16px;line-height:1.55;">
                <p style="margin:0 0 12px;font-size:20px;font-weight:700;">Thank you for buying the Film Pack.</p>
                <p style="margin:0 0 18px;">Paste this key in the editor. It unlocks the 12 Film Pack looks. Creator keys also unlock the pack. There is no account.</p>
                <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5c675d;">Your license key</p>
                <p style="margin:0 0 20px;padding:14px 16px;border-radius:10px;background:#f7f9f4;border:1px solid #e3e7df;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;word-break:break-all;">${safeKey}</p>
                <p style="margin:0 0 18px;">Gracias por comprar el Pack Film. Pega esta clave en el editor. Desbloquea los 12 looks. Las claves de Creator también lo incluyen.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject, text, html }
}

async function sendLicenseEmail(
  fetchImpl: FetchImpl,
  apiKey: string,
  to: string,
  key: string,
  kind: 'pro' | 'film' = 'pro',
): Promise<boolean> {
  const email = kind === 'film' ? filmPackLicenseEmail(key) : creatorLicenseEmail(key)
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

export async function handlePolarWebhook(request: Request, deps: PolarWebhookDeps = {}): Promise<Response> {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'method' })

  const env = deps.env ?? process.env
  const secret = env.POLAR_WEBHOOK_SECRET?.trim() ?? ''
  if (!secret) return json(503, { ok: false, error: 'unavailable' })

  let body = ''
  try {
    body = await request.text()
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  if (body.length > MAX_BODY) return json(400, { ok: false, error: 'invalid' })

  const verified = verifyPolarWebhook({
    body,
    id: request.headers.get('webhook-id'),
    timestamp: request.headers.get('webhook-timestamp'),
    signature: request.headers.get('webhook-signature'),
    secret,
    nowMs: deps.now?.() ?? Date.now(),
  })
  if (!verified.ok) return json(403, { ok: false, error: verified.reason })

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return json(400, { ok: false, error: 'invalid' })
  }
  const event = asRecord(parsed)
  if (!event || typeof event.type !== 'string') return json(200, { ok: true, ignored: true })
  if (event.type !== 'order.paid') return json(200, { ok: true, ignored: true })

  const data = asRecord(event.data)
  if (!data) return json(200, { ok: true, ignored: true })
  const productId = orderProductId(data)
  const filmProductId = expectedFilmPackProductId(env)
  const kind = productId === expectedProductId(env) ? 'pro' : filmProductId && productId === filmProductId ? 'film' : null
  if (!kind) return json(200, { ok: true, ignored: true })

  const email = customerEmail(data)
  if (!email) return json(200, { ok: true, ignored: true })

  const privateKey = env.PRO_PRIVATE_KEY ?? ''
  const resendKey = env.RESEND_API_KEY?.trim() ?? ''
  if (!privateKey.trim() || !resendKey) return json(503, { ok: false, error: 'unavailable' })

  const orderId = typeof data.id === 'string' ? data.id : ''
  let key = ''
  try {
    const issue = kind === 'film' ? issueFilmPackKey : issueCreatorKey
    key = issue(privateKey, { now: deps.now?.() ?? Date.now(), orderId: orderId || undefined })
  } catch {
    return json(500, { ok: false, error: 'failed' })
  }

  try {
    const sent = await sendLicenseEmail(deps.fetchImpl ?? fetch, resendKey, email, key, kind)
    if (!sent) return json(502, { ok: false, error: 'failed' })
    return json(200, { ok: true })
  } catch {
    return json(502, { ok: false, error: 'failed' })
  }
}
