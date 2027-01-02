/**
 * Welcome sequence copy. Honest dates, no em dashes. Spanish uses "clave".
 */
import { CREATOR_PRODUCT_ID } from './polarWebhook.js'

export const WELCOME_DISCOUNT_EUR_CENTS = 500
export const WELCOME_DISCOUNT_DAYS = 7
export { CREATOR_PRODUCT_ID }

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

function wrapHtml(title: string, body: string, unsubUrl: string, lang: WelcomeLang): string {
  const unsub = lang === 'es' ? 'Darte de baja' : 'Unsubscribe'
  return `<!DOCTYPE html><html lang="${lang}"><body style="font-family:Georgia,serif;line-height:1.5;color:#1a1a1a;max-width:36rem;margin:0 auto;padding:1.5rem">
<h1 style="font-size:1.35rem">${escapeHtml(title)}</h1>
${body}
<p style="margin-top:2rem;font-size:0.9rem;color:#555"><a href="${escapeHtml(unsubUrl)}">${unsub}</a></p>
</body></html>`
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
  if (lang === 'es') {
    const discount = discountCode && expiresAt
      ? `Tu código de 5 € de descuento en Creator es ${discountCode}. Caduca el ${formatExpiry(expiresAt, 'es')}. Ábrelo en el pago: ${checkoutUrl}`
      : 'El descuento de 5 € no está disponible en este momento. El pack de bienvenida sí está activo.'
    const subject = 'Tu pack de bienvenida de Lightframes'
    const text = [
      'Gracias por apuntarte.',
      '',
      'Tu pack de bienvenida ya está activo en este navegador. Esta es tu clave, por si la necesitas en otro dispositivo:',
      key,
      '',
      'Pégala en el editor, en el panel de presets, sección Pack de bienvenida.',
      '',
      discount,
      '',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ].join('\n')
    const html = wrapHtml(
      subject,
      `<p>Gracias por apuntarte.</p>
<p>Tu pack de bienvenida ya está activo en este navegador. Esta es tu clave, por si la necesitas en otro dispositivo:</p>
<p><code>${escapeHtml(key)}</code></p>
<p>Pégala en el editor, en el panel de presets, sección Pack de bienvenida.</p>
<p>${escapeHtml(discount)}</p>`,
      unsubUrl,
      lang,
    )
    return { subject, text, html }
  }
  const discount = discountCode && expiresAt
    ? `Your 5 € off Creator code is ${discountCode}. It expires on ${formatExpiry(expiresAt, 'en')}. Open checkout: ${checkoutUrl}`
    : 'The 5 € discount is not available right now. The welcome pack is unlocked.'
  const subject = 'Your Lightframes welcome pack'
  const text = [
    'Thanks for signing up.',
    '',
    'Your welcome pack is already unlocked in this browser. Here is your key, in case you need it on another device:',
    key,
    '',
    'Paste it in the editor, in the presets panel, Welcome pack section.',
    '',
    discount,
    '',
    `To stop these emails: ${unsubUrl}`,
  ].join('\n')
  const html = wrapHtml(
    subject,
    `<p>Thanks for signing up.</p>
<p>Your welcome pack is already unlocked in this browser. Here is your key, in case you need it on another device:</p>
<p><code>${escapeHtml(key)}</code></p>
<p>Paste it in the editor, in the presets panel, Welcome pack section.</p>
<p>${escapeHtml(discount)}</p>`,
    unsubUrl,
    lang,
  )
  return { subject, text, html }
}

export function welcomeDay3Email(opts: { lang: WelcomeLang; unsubUrl: string }): WelcomeMail {
  const { lang, unsubUrl } = opts
  if (lang === 'es') {
    const subject = 'Un consejo: presets y LUTs en lote'
    const text = [
      'Un consejo del editor: aplica un preset o un look del pack a varias fotos a la vez.',
      '',
      'Selecciona las fotos en la tira, abre Presets y pulsa el look. La exportación en lote usa el mismo ajuste en todas.',
      '',
      'Si tienes Creator, también puedes exportar el look actual como LUT .cube o preset .xmp.',
      '',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ].join('\n')
    const html = wrapHtml(
      subject,
      `<p>Un consejo del editor: aplica un preset o un look del pack a varias fotos a la vez.</p>
<p>Selecciona las fotos en la tira, abre Presets y pulsa el look. La exportación en lote usa el mismo ajuste en todas.</p>
<p>Si tienes Creator, también puedes exportar el look actual como LUT .cube o preset .xmp.</p>`,
      unsubUrl,
      lang,
    )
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
    `To stop these emails: ${unsubUrl}`,
  ].join('\n')
  const html = wrapHtml(
    subject,
    `<p>One editor tip: apply a preset or a pack look to several photos at once.</p>
<p>Select the photos in the filmstrip, open Presets, and tap the look. Batch export uses the same grade on every photo.</p>
<p>With Creator you can also export the current look as a .cube LUT or an .xmp preset.</p>`,
    unsubUrl,
    lang,
  )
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
      'Creator incluye todos los packs de presets actuales y futuros, exportar LUT y preset, marca de agua con logo, ampliación 4× y reducción de ruido a tamaño completo.',
      '',
      `Pagar con el código: ${checkoutUrl}`,
      '',
      `Para dejar de recibir estos correos: ${unsubUrl}`,
    ].join('\n')
    const html = wrapHtml(
      subject,
      `<p>Tu código <code>${escapeHtml(discountCode)}</code> de 5 € de descuento en Creator caduca el ${escapeHtml(when)}. Mañana deja de valer.</p>
<p>Creator incluye todos los packs de presets actuales y futuros, exportar LUT y preset, marca de agua con logo, ampliación 4× y reducción de ruido a tamaño completo.</p>
<p><a href="${escapeHtml(checkoutUrl)}">Pagar con el código</a></p>`,
      unsubUrl,
      lang,
    )
    return { subject, text, html }
  }
  const subject = 'Your 5 € discount ends tomorrow'
  const text = [
    `Your code ${discountCode} for 5 € off Creator expires on ${when}. After that it no longer applies.`,
    '',
    'Creator includes all current and future preset packs, LUT and preset export, a logo watermark, 4× upscale, and full-size denoise.',
    '',
    `Checkout with the code: ${checkoutUrl}`,
    '',
    `To stop these emails: ${unsubUrl}`,
  ].join('\n')
  const html = wrapHtml(
    subject,
    `<p>Your code <code>${escapeHtml(discountCode)}</code> for 5 € off Creator expires on ${escapeHtml(when)}. After that it no longer applies.</p>
<p>Creator includes all current and future preset packs, LUT and preset export, a logo watermark, 4× upscale, and full-size denoise.</p>
<p><a href="${escapeHtml(checkoutUrl)}">Checkout with the code</a></p>`,
    unsubUrl,
    lang,
  )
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
