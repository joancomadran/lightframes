/**
 * "What's missing?" answers from the editor, emailed to the maintainer through Resend (HTML and plain text).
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
  /** How the visitor heard about Lightframes, from the same card. */
  referral?: Referral
  /** Optional thank-you answers from the same card. */
  why?: Why
  cloudAi?: CloudAi
  cloudPlan?: CloudPlan
}

/** Spanish labels: the email goes to the maintainer. `short` heads the subject line. */
const USES = {
  hobby: { long: 'Sus fotos, por afición', short: 'Afición' },
  pro: { long: 'Trabajo de fotógrafo (encargos, clientes)', short: 'Profesional' },
  social: { long: 'Contenido para redes o su marca', short: 'Redes' },
  learning: { long: 'Aprendiendo fotografía', short: 'Aprendiendo' },
} as const
type Use = keyof typeof USES

const REFERRALS = {
  google: 'Google',
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  x: 'X (Twitter)',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  reddit: 'Reddit',
  github: 'GitHub',
  friend: 'Un amigo o conocido',
  other: 'Otro',
} as const
type Referral = keyof typeof REFERRALS

const WHYS = {
  free: 'Gratis y sin registro',
  local: 'Porque las fotos no se suben',
  once: 'Pago único sin suscripción',
  ai: 'IA local (ampliar, quitar ruido)',
  presets: 'Presets y LUTs',
  raw: 'Abrir RAW',
} as const
type Why = keyof typeof WHYS

const CLOUD_AIS = {
  yes: 'Sí, sin problema',
  local_only: 'Solo si funciona en local',
  no: 'No',
} as const
type CloudAi = keyof typeof CLOUD_AIS

const CLOUD_PLANS = {
  none: 'No lo usaría',
  monthly_150: '9,99 €/mes con 150 ediciones',
  monthly_120_byok: '9,99 €/mes con 120 ediciones + su propia clave de Google',
  monthly_300: '19 €/mes con 300 ediciones',
} as const
type CloudPlan = keyof typeof CLOUD_PLANS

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
  if (typeof record.referral === 'string' && Object.hasOwn(REFERRALS, record.referral)) {
    feedback.referral = record.referral as Referral
  }
  if (typeof record.why === 'string' && Object.hasOwn(WHYS, record.why)) feedback.why = record.why as Why
  if (typeof record.cloudAi === 'string' && Object.hasOwn(CLOUD_AIS, record.cloudAi)) {
    feedback.cloudAi = record.cloudAi as CloudAi
  }
  if (typeof record.cloudPlan === 'string' && Object.hasOwn(CLOUD_PLANS, record.cloudPlan)) {
    feedback.cloudPlan = record.cloudPlan as CloudPlan
  }
  return feedback
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function mailtoHref(email: string): string {
  const at = email.lastIndexOf('@')
  return `mailto:${encodeURIComponent(email.slice(0, at))}@${email.slice(at + 1)}`
}

function details(feedback: Feedback): [string, string][] {
  return [
    ['Para qué lo usa', feedback.use ? USES[feedback.use].long : 'No ha respondido'],
    ['Cómo nos conoció', feedback.referral ? REFERRALS[feedback.referral] : 'No ha respondido'],
    ['Por qué eligió Lightframes', feedback.why ? WHYS[feedback.why] : 'No ha respondido'],
    ['IA en la nube', feedback.cloudAi ? CLOUD_AIS[feedback.cloudAi] : 'No ha respondido'],
    ['Plan Pro de IA en la nube', feedback.cloudPlan ? CLOUD_PLANS[feedback.cloudPlan] : 'No ha respondido'],
    ['Desde', feedback.source === 'export' ? 'Pregunta tras exportar' : 'Enlace «¿Qué echas en falta?»'],
    ['Idioma', feedback.language === 'es' ? 'Español' : 'Inglés'],
    ['Dispositivo', feedback.device === 'phone' ? 'Móvil' : 'Ordenador'],
    ['Versión', feedback.version],
    ['Correo', feedback.email ?? 'No ha dejado correo'],
  ]
}

/**
 * HTML with a plain-text twin. Everything the visitor typed is escaped, so it is only ever shown as text.
 * Labels are in Spanish: the email goes to the maintainer, whatever language the visitor used.
 */
export function feedbackEmail(feedback: Feedback): { subject: string; text: string; html: string } {
  const firstLine = feedback.message.split('\n')[0].trim()
  const preview = firstLine.length > 60 ? `${firstLine.slice(0, 59)}…` : firstLine
  const tag = feedback.use ? `${USES[feedback.use].short} · ` : ''
  const rows = details(feedback)

  const text = [
    'Nuevo mensaje en Lightframes',
    '',
    feedback.message,
    '',
    '—',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    feedback.email ? 'Responde a este correo para contestarle.' : 'No ha dejado correo: no se le puede contestar.',
  ].join('\n')

  const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
  const rowHtml = rows
    .map(
      ([label, value], index) => `
            <tr>
              <td style="padding:10px 0;${index ? 'border-top:1px solid #edf0ea;' : ''}color:#6b7568;font-size:13px;width:140px;vertical-align:top;">${escapeHtml(label)}</td>
              <td style="padding:10px 0;${index ? 'border-top:1px solid #edf0ea;' : ''}color:#141a12;font-size:14px;vertical-align:top;">${escapeHtml(value)}</td>
            </tr>`,
    )
    .join('')
  const reply = feedback.email
    ? `
          <tr>
            <td style="padding:8px 32px 28px;">
              <a href="${escapeHtml(mailtoHref(feedback.email))}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#c8f560;color:#141a12;font-weight:600;font-size:14px;text-decoration:none;">Responder a ${escapeHtml(feedback.email)}</a>
              <p style="margin:10px 0 0;color:#6b7568;font-size:12px;">También puedes responder directamente a este correo.</p>
            </td>
          </tr>`
    : `
          <tr>
            <td style="padding:8px 32px 28px;color:#6b7568;font-size:13px;">No ha dejado correo, así que no se le puede contestar.</td>
          </tr>`

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>Nuevo mensaje en Lightframes</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f3ee;font-family:${font};">
    <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3ee;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e7df;">
            <tr>
              <td style="background:#141a12;padding:20px 32px;">
                <span style="color:#c8f560;font-size:18px;font-weight:700;letter-spacing:-0.01em;">Lightframes</span>
                <span style="color:#8f9c90;font-size:13px;padding-left:8px;">Nuevo mensaje</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 8px;">
                <div style="border-left:4px solid #c8f560;background:#f7f9f4;border-radius:0 10px 10px 0;padding:16px 18px;color:#141a12;font-size:16px;line-height:1.55;white-space:pre-wrap;word-break:break-word;">${escapeHtml(feedback.message)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 8px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowHtml}
                </table>
              </td>
            </tr>${reply}
          </table>
          <p style="margin:16px 0 0;color:#8f9c90;font-size:12px;">Enviado desde el editor de lightframes.si. No se guarda nada: este correo es la única copia.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject: `Lightframes · ${tag}«${preview}»`, text, html }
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

  const { subject, text: body, html } = feedbackEmail(feedback)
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
        html,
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
