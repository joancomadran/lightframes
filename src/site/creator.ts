import type { Lang } from './i18n'

export const creatorPath = {
  en: '/creator',
  es: '/es/creator',
} as const satisfies Record<Lang, string>

export const creatorAlternates = {
  en: creatorPath.en,
  es: creatorPath.es,
}

export const creatorUpdated = new Date('2026-12-23')

/** Polar checkout link for Lightframes Creator, 29 EUR once. */
export const CREATOR_CHECKOUT_URL =
  'https://buy.polar.sh/polar_cl_ikZd8PvJCcaHu8sNCLNpzsm4QdjXPzaENrzsP3lAur2'

export const CREATOR_PRODUCT_ID = '2df54b9f-05f6-40fb-b642-a0641e6627e5'

export const CREATOR_SUPPORT_EMAIL = 'support@lightframes.si'

/** Hosted Polar checkout, used as the embed target and as the no-script fallback. */
export function creatorCheckoutUrl(lang: Lang, discountCode?: string | null): string {
  const url = new URL(CREATOR_CHECKOUT_URL)
  url.searchParams.set('theme', 'dark')
  if (lang === 'es') url.searchParams.set('locale', 'es')
  const fromArg = discountCode?.trim() ?? ''
  const fromPage =
    typeof location !== 'undefined' ? new URLSearchParams(location.search).get('discount_code')?.trim() ?? '' : ''
  const code = fromArg || fromPage
  if (/^[A-Za-z0-9]{3,256}$/.test(code)) url.searchParams.set('discount_code', code)
  return url.toString()
}

export const creator = {
  en: {
    title: 'Creator: one key, every device',
    description:
      'Buy Lightframes Creator once: AI upscale 4×, AI on whole batches and full-size noise reduction. 29 EUR, no subscription, just a key. Early adopter price.',
    h1: 'One payment. Lifetime access.',
    lead: 'AI upscale 4×, batch AI, full-size denoise, and future Creator features included. No subscription, no account; photos stay on your device.',
    flag: 'Available now',
    heroAmount: '29 €',
    heroTerm: 'one-time payment',
    heroBadge: 'Early adopter',
    heroNote: 'Polar checkout · Key emailed from support@lightframes.si',
    price: '29 EUR, one payment. No subscription, no account: just a key. Early adopter price.',
    notCharged: 'Polar takes the payment. Your key arrives by email from support@lightframes.si.',
    formAnchor: 'buy',
    activateAnchor: 'activate',
    visual: {
      label: 'Illustration: the editor with the same Creator key on a computer and on a phone',
      caption: 'Illustration. The looks come from the free Lightframes pack.',
      panel: 'Presets',
      key: 'Creator key',
    },
    includedTitle: "What's included",
    statusNow: 'In the editor now',
    statusPlanned: 'Planned',
    included: [
      { icon: 'upscale', text: 'AI upscale 4× (free goes up to 2×)', now: true },
      { icon: 'brand', text: 'All current and future preset packs included', now: true },
      { icon: 'batch', text: 'AI on whole batches: upscale and noise reduction on many photos at once', now: true },
      { icon: 'denoise', text: 'AI noise reduction at full size, with adjustable strength', now: true },
      { icon: 'export', text: 'Export your edit as a .cube LUT or a Lightroom .xmp preset', now: true },
      { icon: 'brand', text: 'Logo watermark on export, with position, size, opacity and margin', now: true },
      { icon: 'brand', text: 'Brand kit: colours and export templates' },
      { icon: 'carousel', text: 'Extra collage layouts: golden ratio, spotlight, staggered and more', now: true },
      { icon: 'carousel', text: 'Advanced carousel templates' },
      { icon: 'export', text: 'A backup file with your presets, templates and brand kit, to move them to another device' },
      { icon: 'updates', text: 'New features and updates, with no renewal' },
    ],
    promisesTitle: 'What stays the same',
    promises: [
      'Original photos never leave your device. No uploads.',
      'No account and no cloud: the key is checked in your browser.',
      'The free editor keeps working with no account, as today.',
      'No ads in the editor, with or without Creator.',
    ],
    formTitle: 'Buy Creator',
    steps: [
      'Pay 29 EUR once with Polar. No subscription.',
      'We email your Creator key from support@lightframes.si.',
      'Paste the key here or in the editor. It works on every device.',
    ],
    offer: {
      name: 'Creator',
      amount: '29',
      unit: 'EUR, one payment',
      note: 'No subscription and no account. You get a key and paste it here or in the editor. Includes future Creator features.',
      badge: 'Early adopter',
    },
    submit: 'Buy Creator',
    pending: 'Opening checkout…',
    haveKey: 'I already have a key',
    recoverKey: 'Recover my key',
    recoverEmail: 'Email used at checkout',
    recoverSend: 'Send my key',
    recoverDone: "If that email has a purchase, we've sent your key.",
    recoverInvalid: 'Enter a valid email address.',
    recoverFailed: 'The key could not be sent just now. Try again in a moment.',
    activateTitle: 'Activate Creator',
    activateLead: 'Paste the LF-CREATOR- key from your email. It is checked on this device and never sent to us.',
    keyLabel: 'Creator key',
    keyPlaceholder: 'LF-CREATOR-…',
    activate: 'Activate and open the editor',
    checking: 'Checking…',
    invalid: 'That key is not valid. Check that you pasted all of it.',
    activated: 'Creator is active on this device. Opening the editor…',
    activeTitle: 'Creator active on this device',
    activeLead: 'AI upscale 4×, AI on whole batches and full-size noise reduction are unlocked in the editor.',
    openEditor: 'Open the editor',
    successTitle: 'Payment received',
    success:
      'Your Creator license key has been sent by email from support@lightframes.si. If it is not in your inbox, check spam. Paste the key below to unlock Creator on this device.',
    fallback: 'If checkout does not open, use this Polar payment link.',
    noscript: 'JavaScript is needed to open checkout on this page. You can still pay with the Polar link, then paste your key in the editor.',
    faqTitle: 'Questions',
    faq: [
      {
        q: 'Is Creator available now?',
        a: 'Yes. Creator is one payment of 29 EUR: no subscription, no account, just a key. Future Creator features are included, with no extra payment. After you pay, the key arrives by email from support@lightframes.si.',
      },
      {
        q: 'Will my photos be uploaded?',
        a: 'No. Original photos stay on your device. Creator has no cloud: the key is checked in your browser and is not sent anywhere. No uploads.',
      },
      {
        q: 'Can I use it on more than one device?',
        a: 'Yes. Paste the same key in the editor on your computer, phone or tablet. There is no account to sign in to, and the free editor keeps working without one.',
      },
      {
        q: 'Where do I paste the key?',
        a: 'On this page, under Activate Creator, or in the editor with Unlock Creator. If the email is missing, check spam for a message from support@lightframes.si.',
      },
    ],
  },
  es: {
    title: 'Creator: una clave, tus dispositivos',
    description:
      'Compra Lightframes Creator una vez: ampliar con IA a 4×, IA en lotes y ruido a tamaño completo. 29 EUR, sin suscripción, solo una clave. Precio de lanzamiento.',
    h1: 'Un pago. Acceso de por vida.',
    lead: 'IA 4×, IA por lotes, reducción de ruido completa y futuras funciones Creator incluidas. Sin suscripción ni cuenta; tus fotos no salen del dispositivo.',
    flag: 'Ya disponible',
    heroAmount: '29 €',
    heroTerm: 'pago único',
    heroBadge: 'Precio inicial',
    heroNote: 'Pago con Polar · Clave por correo desde support@lightframes.si',
    price: '29 EUR, un solo pago. Sin suscripción ni cuenta: solo una clave. Precio de primeros usuarios.',
    notCharged: 'El pago lo gestiona Polar. La clave llega por correo desde support@lightframes.si.',
    formAnchor: 'comprar',
    activateAnchor: 'activar',
    visual: {
      label: 'Ilustración: el editor con la misma clave de Creator en un ordenador y en un móvil',
      caption: 'Ilustración. Los looks son del pack gratuito de Lightframes.',
      panel: 'Presets',
      key: 'Clave Creator',
    },
    includedTitle: 'Qué incluye',
    statusNow: 'Ya en el editor',
    statusPlanned: 'Previsto',
    included: [
      { icon: 'upscale', text: 'Ampliar con IA a 4× (gratis llega a 2×)', now: true },
      { icon: 'brand', text: 'Incluye todos los packs de presets actuales y futuros', now: true },
      { icon: 'batch', text: 'IA en lotes enteros: ampliar y reducir el ruido de muchas fotos a la vez', now: true },
      { icon: 'denoise', text: 'Reducción de ruido con IA a tamaño completo, con intensidad ajustable', now: true },
      { icon: 'export', text: 'Exporta tu edición como LUT .cube o preset .xmp para Lightroom', now: true },
      { icon: 'brand', text: 'Logo en la exportación, con posición, tamaño, opacidad y margen', now: true },
      { icon: 'brand', text: 'Kit de marca: colores y plantillas de exportación' },
      { icon: 'carousel', text: 'Diseños de collage extra: proporción áurea, foco central, escalonados y más', now: true },
      { icon: 'carousel', text: 'Plantillas avanzadas de carrusel' },
      { icon: 'export', text: 'Un archivo de copia con tus presets, plantillas y kit de marca, para llevarlos a otro dispositivo' },
      { icon: 'updates', text: 'Funciones nuevas y actualizaciones, sin renovar nada' },
    ],
    promisesTitle: 'Qué no cambia',
    promises: [
      'Las fotos originales no salen de tu dispositivo. Sin subir nada.',
      'Sin cuenta y sin nube: la clave se comprueba en tu navegador.',
      'El editor gratis sigue funcionando sin cuenta, como ahora.',
      'El editor no tiene anuncios, con o sin Creator.',
    ],
    formTitle: 'Comprar Creator',
    steps: [
      'Pagas 29 EUR una vez con Polar. Sin suscripción.',
      'Te enviamos la clave de Creator desde support@lightframes.si.',
      'Pegas la clave aquí o en el editor. Vale en todos tus dispositivos.',
    ],
    offer: {
      name: 'Creator',
      amount: '29',
      unit: 'EUR, un solo pago',
      note: 'Sin suscripción y sin cuenta. Recibes una clave y la pegas aquí o en el editor. Incluye futuras funciones Creator.',
      badge: 'Primeros usuarios',
    },
    submit: 'Comprar Creator',
    pending: 'Abriendo el pago…',
    haveKey: 'Ya tengo una clave',
    recoverKey: 'Recuperar mi clave',
    recoverEmail: 'Correo usado en el pago',
    recoverSend: 'Enviar mi clave',
    recoverDone: 'Si ese correo tiene una compra, te hemos enviado la clave.',
    recoverInvalid: 'Escribe un correo válido.',
    recoverFailed: 'No se ha podido enviar la clave ahora. Prueba otra vez en un momento.',
    activateTitle: 'Activar Creator',
    activateLead: 'Pega la clave LF-CREATOR- del correo. Se comprueba en este dispositivo y no se nos envía.',
    keyLabel: 'Clave de Creator',
    keyPlaceholder: 'LF-CREATOR-…',
    activate: 'Activar y abrir el editor',
    checking: 'Comprobando…',
    invalid: 'Esa clave no es válida. Comprueba que la has pegado entera.',
    activated: 'Creator está activo en este dispositivo. Abriendo el editor…',
    activeTitle: 'Creator activo en este dispositivo',
    activeLead: 'Ampliar con IA a 4×, la IA en lotes enteros y el ruido a tamaño completo quedan desbloqueados en el editor.',
    openEditor: 'Abrir el editor',
    successTitle: 'Pago recibido',
    success:
      'Tu clave de licencia Creator se ha enviado por correo desde support@lightframes.si. Si no la ves, mira en spam. Pega la clave abajo para desbloquear Creator en este dispositivo.',
    fallback: 'Si el pago no se abre, usa este enlace de Polar.',
    noscript: 'Hace falta JavaScript para abrir el pago en esta página. Aun así puedes pagar con el enlace de Polar y pegar la clave en el editor.',
    faqTitle: 'Preguntas',
    faq: [
      {
        q: '¿Creator ya está disponible?',
        a: 'Sí. Creator es un solo pago de 29 EUR: sin suscripción, sin cuenta, solo una clave. Las futuras funciones Creator están incluidas, sin pago extra. Después del pago, la clave llega por correo desde support@lightframes.si.',
      },
      {
        q: '¿Se suben mis fotos?',
        a: 'No. Las fotos originales se quedan en tu dispositivo. Creator no tiene nube: la clave se comprueba en tu navegador y no se envía a ningún sitio. Sin subir nada.',
      },
      {
        q: '¿Puedo usarlo en más de un dispositivo?',
        a: 'Sí. Pega la misma clave en el editor de tu ordenador, móvil o tableta. No hay cuenta con la que iniciar sesión, y el editor gratis sigue funcionando sin ella.',
      },
      {
        q: '¿Dónde pego la clave?',
        a: 'En esta página, en Activar Creator, o en el editor con Desbloquear Creator. Si no llega el correo, mira en spam un mensaje de support@lightframes.si.',
      },
    ],
  },
} as const
