/**
 * Welcome sequence copy. Honest dates, no em dashes. Spanish uses "clave".
 * HTML is table-based with inline styles so Gmail and Outlook keep the layout.
 */
import { CREATOR_PRODUCT_ID } from './polarWebhook.js'

export const WELCOME_DISCOUNT_EUR_CENTS = 500
export const WELCOME_DISCOUNT_DAYS = 7
export { CREATOR_PRODUCT_ID }

const SITE = 'https://www.lightframes.si'
const LOGO_URL = `${SITE}/email/logo.png`
const TIP_IMAGE_URL = `${SITE}/email/batch-tip.jpg`

export type WelcomeLang = 'en' | 'es'

export type WelcomeMail = {
  subject: string
  text: string
  html: string
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function formatExpiry(iso: string, lang: WelcomeLang): string {
  const date = new Date(iso)
  return date.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function editorUrl(lang: WelcomeLang): string {
  return lang === 'es' ? `${SITE}/es/editor` : `${SITE}/editor`
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 12px;">
  <tr>
    <td bgcolor="#c8f560" style="border-radius:8px;background:#c8f560;">
      <a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 22px;font-family:Figtree,Segoe UI,sans-serif;font-size:16px;font-weight:700;line-height:1.2;color:#141a12;text-decoration:none;">${escapeHtml(label)}</a>
    </td>
  </tr>
</table>`
}

function secondaryLink(href: string, label: string): string {
  return `<p style="margin:0 0 18px;"><a href="${escapeHtml(href)}" style="color:#c8f560;font-size:15px;text-decoration:underline;">${escapeHtml(label)}</a></p>`
}

function wrapHtml(opts: {
  lang: WelcomeLang
  subject: string
  preheader: string
  body: string
  unsubUrl: string
}): string {
  const { lang, subject, preheader, body, unsubUrl } = opts
  const unsub = lang === 'es' ? 'Darte de baja' : 'Unsubscribe'
  const why =
    lang === 'es'
      ? 'Recibes este correo porque pediste el pack de bienvenida de Lightframes.'
      : 'You are getting this email because you asked for the Lightframes welcome pack.'
  const photos =
    lang === 'es' ? 'Tus fotos nunca salen de tu dispositivo.' : 'Your photos never leave your device.'
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <meta name="supported-color-schemes" content="dark light">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#0c100e;font-family:Figtree,Segoe UI,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0c100e" style="background:#0c100e;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#121816" style="max-width:560px;background:#121816;border-radius:14px;overflow:hidden;border:1px solid #243028;">
          <tr>
            <td bgcolor="#141a12" style="background:#141a12;padding:18px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:10px;vertical-align:middle;">
                    <img src="${LOGO_URL}" width="32" height="32" alt="Lightframes" style="display:block;border:0;width:32px;height:32px;">
                  </td>
                  <td style="vertical-align:middle;">
                    <span style="color:#c8f560;font-size:18px;font-weight:700;letter-spacing:-0.01em;">Lightframes</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:4px;background:#c8f560;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;color:#e8efe4;font-size:16px;line-height:1.55;">
              ${body}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 24px;color:#8f9c90;font-size:12px;line-height:1.5;">
              <p style="margin:0 0 8px;">${why}</p>
              <p style="margin:0 0 8px;">${photos}</p>
              <p style="margin:0;"><a href="${escapeHtml(unsubUrl)}" style="color:#c8f560;">${unsub}</a> · <a href="mailto:support@lightframes.si" style="color:#8f9c90;">support@lightframes.si</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function welcomeDay0Email(opts: {
  lang: WelcomeLang
  key: string
  discountCode: string | null
  expiresAt: string | null
  checkoutUrl: string
  unsubUrl: string
}): WelcomeMail {
  const { lang, key, discountCode, expiresAt, checkoutUrl, unsubUrl } = opts
  const editor = editorUrl(lang)
  if (lang === 'es') {
    const subject = 'Tu pack de bienvenida de Lightframes'
    const discountText = discountCode && expiresAt
      ? `Tu código de 5 € de descuento en Creator es ${discountCode}. Caduca el ${formatExpiry(expiresAt, 'es')}.`
      : 'El descuento de 5 € no está disponible en este momento. El pack de bienvenida sí está activo.'
    const text = [
      'Gracias por apuntarte.',
      '',
      'Tu pack de bienvenida ya está activo en este navegador. Esta es tu clave, por si la necesitas en otro dispositivo:',
      key,
      '',
      'Pégala en el editor, en el panel de presets, sección Pack de bienvenida.',
      editor,
      '',
      discountText,
      discountCode ? `Usar mi descuento de 5 €: ${checkoutUrl}` : '',
      '',
      'Tus fotos nunca salen de tu dispositivo.',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ]
      .filter((line, index, all) => line !== '' || all[index - 1] !== '')
      .join('\n')
    const discountHtml = discountCode && expiresAt
      ? `<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Descuento Creator</p>
<p style="margin:0 0 16px;">Tu código <strong style="color:#c8f560;">${escapeHtml(discountCode)}</strong> quita 5 € en Creator. Caduca el ${escapeHtml(formatExpiry(expiresAt, 'es'))}.</p>
${button(checkoutUrl, 'Usar mi descuento de 5 €')}`
      : `<p style="margin:0 0 16px;">El descuento de 5 € no está disponible en este momento. El pack de bienvenida sí está activo.</p>`
    const html = wrapHtml({
      lang,
      subject,
      preheader: 'Tu pack de bienvenida ya está activo. Aquí tienes la clave.',
      unsubUrl,
      body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Tu pack de bienvenida</p>
<p style="margin:0 0 16px;">Gracias por apuntarte. Los cuatro looks ya están activos en este navegador.</p>
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Tu clave</p>
<p style="margin:0 0 16px;padding:14px 16px;border-radius:10px;background:#1e2822;border:1px solid #243028;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;word-break:break-all;color:#c8f560;">${escapeHtml(key)}</p>
<p style="margin:0 0 18px;">Pégala en el editor, en el panel de presets, sección Pack de bienvenida, si la necesitas en otro dispositivo.</p>
${discountHtml}
${secondaryLink(editor, 'Abrir el editor')}`,
    })
    return { subject, text, html }
  }
  const subject = 'Your Lightframes welcome pack'
  const discountText = discountCode && expiresAt
    ? `Your 5 € off Creator code is ${discountCode}. It expires on ${formatExpiry(expiresAt, 'en')}.`
    : 'The 5 € discount is not available right now. The welcome pack is unlocked.'
  const text = [
    'Thanks for signing up.',
    '',
    'Your welcome pack is already unlocked in this browser. Here is your key, in case you need it on another device:',
    key,
    '',
    'Paste it in the editor, in the presets panel, Welcome pack section.',
    editor,
    '',
    discountText,
    discountCode ? `Use my 5 € discount: ${checkoutUrl}` : '',
    '',
    'Your photos never leave your device.',
    `To stop these emails: ${unsubUrl}`,
  ]
    .filter((line, index, all) => line !== '' || all[index - 1] !== '')
    .join('\n')
  const discountHtml = discountCode && expiresAt
    ? `<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Creator discount</p>
<p style="margin:0 0 16px;">Your code <strong style="color:#c8f560;">${escapeHtml(discountCode)}</strong> takes 5 € off Creator. It expires on ${escapeHtml(formatExpiry(expiresAt, 'en'))}.</p>
${button(checkoutUrl, 'Use my 5 € discount')}`
    : `<p style="margin:0 0 16px;">The 5 € discount is not available right now. The welcome pack is unlocked.</p>`
  const html = wrapHtml({
    lang,
    subject,
    preheader: 'Your welcome pack is unlocked. Here is your key.',
    unsubUrl,
    body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Your welcome pack</p>
<p style="margin:0 0 16px;">Thanks for signing up. The four looks are already unlocked in this browser.</p>
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Your key</p>
<p style="margin:0 0 16px;padding:14px 16px;border-radius:10px;background:#1e2822;border:1px solid #243028;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;word-break:break-all;color:#c8f560;">${escapeHtml(key)}</p>
<p style="margin:0 0 18px;">Paste it in the editor, in the presets panel, Welcome pack section, if you need it on another device.</p>
${discountHtml}
${secondaryLink(editor, 'Open the editor')}`,
  })
  return { subject, text, html }
}

export function welcomeDay3Email(opts: { lang: WelcomeLang; unsubUrl: string }): WelcomeMail {
  const { lang, unsubUrl } = opts
  const editor = editorUrl(lang)
  if (lang === 'es') {
    const subject = 'Un consejo: presets y LUTs en lote'
    const text = [
      'Un consejo del editor: aplica un preset o un look del pack a varias fotos a la vez.',
      '',
      'Selecciona las fotos en la tira, abre Presets y pulsa el look. La exportación en lote usa el mismo ajuste en todas.',
      '',
      'Si tienes Creator, también puedes exportar el look actual como LUT .cube o preset .xmp.',
      '',
      `Abrir el editor: ${editor}`,
      '',
      'Tus fotos nunca salen de tu dispositivo.',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ].join('\n')
    const html = wrapHtml({
      lang,
      subject,
      preheader: 'Aplica un look a varias fotos a la vez.',
      unsubUrl,
      body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Presets y LUTs en lote</p>
<p style="margin:0 0 16px;">Un consejo del editor: aplica un preset o un look del pack a varias fotos a la vez.</p>
<p style="margin:0 0 16px;"><img src="${TIP_IMAGE_URL}" width="504" alt="Dos fotos abiertas en Lightframes para aplicar el mismo look" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:10px;"></p>
<p style="margin:0 0 16px;">Selecciona las fotos en la tira, abre Presets y pulsa el look. La exportación en lote usa el mismo ajuste en todas.</p>
<p style="margin:0 0 18px;">Si tienes Creator, también puedes exportar el look actual como LUT .cube o preset .xmp.</p>
${button(editor, 'Abrir el editor')}`,
    })
    return { subject, text, html }
  }
  const subject = 'One editor tip: batch presets and LUTs'
  const text = [
    'One editor tip: apply a preset or a pack look to several photos at once.',
    '',
    'Select the photos in the filmstrip, open Presets, and tap the look. Batch export uses the same grade on every photo.',
    '',
    'With Creator you can also export the current look as a .cube LUT or an .xmp preset.',
    '',
    `Open the editor: ${editor}`,
    '',
    'Your photos never leave your device.',
    `To stop these emails: ${unsubUrl}`,
  ].join('\n')
  const html = wrapHtml({
    lang,
    subject,
    preheader: 'Apply one look to several photos at once.',
    unsubUrl,
    body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Batch presets and LUTs</p>
<p style="margin:0 0 16px;">One editor tip: apply a preset or a pack look to several photos at once.</p>
<p style="margin:0 0 16px;"><img src="${TIP_IMAGE_URL}" width="504" alt="Two photos open in Lightframes so the same look can be applied" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:10px;"></p>
<p style="margin:0 0 16px;">Select the photos in the filmstrip, open Presets, and tap the look. Batch export uses the same grade on every photo.</p>
<p style="margin:0 0 18px;">With Creator you can also export the current look as a .cube LUT or an .xmp preset.</p>
${button(editor, 'Open the editor')}`,
  })
  return { subject, text, html }
}

export function welcomeDay6Email(opts: {
  lang: WelcomeLang
  discountCode: string
  expiresAt: string
  checkoutUrl: string
  unsubUrl: string
}): WelcomeMail {
  const { lang, discountCode, expiresAt, checkoutUrl, unsubUrl } = opts
  const when = formatExpiry(expiresAt, lang)
  if (lang === 'es') {
    const subject = 'Tu descuento de 5 € termina mañana'
    const text = [
      `Tu código ${discountCode} de 5 € de descuento en Creator caduca el ${when}. Mañana deja de valer.`,
      '',
      'Creator incluye:',
      'Todos los packs de presets actuales y futuros',
      'Exportar LUT y preset',
      'Marca de agua con logo',
      'Ampliación 4×',
      'Reducción de ruido a tamaño completo',
      '',
      `Usar mi descuento de 5 €: ${checkoutUrl}`,
      '',
      'Tus fotos nunca salen de tu dispositivo.',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ].join('\n')
    const html = wrapHtml({
      lang,
      subject,
      preheader: `El código ${discountCode} caduca el ${when}.`,
      unsubUrl,
      body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Tu descuento termina mañana</p>
<p style="margin:0 0 16px;">Tu código <strong style="color:#c8f560;">${escapeHtml(discountCode)}</strong> de 5 € de descuento en Creator caduca el ${escapeHtml(when)}. Mañana deja de valer.</p>
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Creator incluye</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Todos los packs de presets actuales y futuros</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Exportar LUT y preset</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Marca de agua con logo</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Ampliación 4×</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Reducción de ruido a tamaño completo</td></tr>
</table>
${button(checkoutUrl, 'Usar mi descuento de 5 €')}`,
    })
    return { subject, text, html }
  }
  const subject = 'Your 5 € discount ends tomorrow'
  const text = [
    `Your code ${discountCode} for 5 € off Creator expires on ${when}. After that it no longer applies.`,
    '',
    'Creator includes:',
    'All current and future preset packs',
    'LUT and preset export',
    'Logo watermark',
    '4× upscale',
    'Full-size denoise',
    '',
    `Use my 5 € discount: ${checkoutUrl}`,
    '',
    'Your photos never leave your device.',
    `To stop these emails: ${unsubUrl}`,
  ].join('\n')
  const html = wrapHtml({
    lang,
    subject,
    preheader: `Code ${discountCode} expires on ${when}.`,
    unsubUrl,
    body: `<p style="margin:0 0 10px;font-size:22px;font-weight:700;line-height:1.3;color:#e8efe4;">Your discount ends tomorrow</p>
<p style="margin:0 0 16px;">Your code <strong style="color:#c8f560;">${escapeHtml(discountCode)}</strong> for 5 € off Creator expires on ${escapeHtml(when)}. After that it no longer applies.</p>
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#8f9c90;">Creator includes</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ All current and future preset packs</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ LUT and preset export</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Logo watermark</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ 4× upscale</td></tr>
  <tr><td style="padding:0 0 8px;color:#e8efe4;">✓ Full-size denoise</td></tr>
</table>
${button(checkoutUrl, 'Use my 5 € discount')}`,
  })
  return { subject, text, html }
}

export function polarWelcomeDiscountBody(opts: {
  code: string
  endsAt: string
}): Record<string, unknown> {
  return {
    name: 'Lightframes welcome 5 EUR',
    type: 'fixed',
    duration: 'once',
    amounts: { eur: WELCOME_DISCOUNT_EUR_CENTS },
    code: opts.code,
    max_redemptions: 1,
    ends_at: opts.endsAt,
    products: [CREATOR_PRODUCT_ID],
  }
}
