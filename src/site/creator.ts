import type { Lang } from './i18n'

export const creatorPath = {
  en: '/creator',
  es: '/es/creator',
} as const satisfies Record<Lang, string>

export const creatorAlternates = {
  en: creatorPath.en,
  es: creatorPath.es,
}

export const creatorUpdated = new Date('2026-12-19')

export const creator = {
  en: {
    title: 'Creator, in development',
    description:
      'Lightframes Creator, in development: AI upscale 4×, AI on whole batches and full-size noise reduction. 29 EUR once. No subscription, no account, just a key.',
    h1: 'One payment, one key, every device',
    lead: 'Lightframes Creator is a planned one-time purchase. You get a key, paste it in the editor on your computer, phone or tablet, and it unlocks AI upscale 4×, AI on whole batches and AI noise reduction at full size. It is in development. Nothing is charged now.',
    flag: 'In development',
    price: '29 EUR, one payment. No subscription, no account: just a key. Early adopter price.',
    notCharged: 'Reserving a spot does not charge you. It only adds your email to the waitlist.',
    formAnchor: 'reserve',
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
      { icon: 'batch', text: 'AI on whole batches: upscale and noise reduction on many photos at once', now: true },
      { icon: 'denoise', text: 'AI noise reduction at full size, with adjustable strength', now: true },
      { icon: 'brand', text: 'Brand kit: your logo, watermark, colours and export templates' },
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
    formTitle: 'Reserve a spot',
    steps: [
      'Leave your email.',
      'We email you when Creator launches, with your early adopter price.',
      'Nothing is charged now, and you can leave the list whenever you want.',
    ],
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    offer: { name: 'Creator', amount: '29', unit: 'EUR, one payment', note: 'No subscription and no account. You get a key and paste it in the editor.', badge: 'Early adopter' },
    consentBefore: 'I agree to Lightframes storing my email with Resend so they can tell me when Creator launches. ',
    privacyLabel: 'Privacy policy',
    submit: 'Reserve my spot',
    pending: 'Saving…',
    success: "You're on the list. We'll email you when Creator launches. Nothing has been charged.",
    messages: {
      invalid: 'Enter a valid email address.',
      consent: 'Please agree to the privacy policy to join the list.',
      unavailable: "The waitlist isn't available right now. Please try again later.",
      failed: "We couldn't save your email. Please try again in a moment.",
      rate: 'Too many attempts. Please wait a minute and try again.',
      browser: "This browser can't send the form. Message @dev_coma on X and we'll add you.",
    },
    noscript: 'JavaScript is required to join the waitlist. You can also message @dev_coma on X.',
    faqTitle: 'Questions',
    faq: [
      {
        q: 'Is Creator available now?',
        a: 'No. It is in development. Reserving a spot only adds your email to the waitlist. You will not be charged. At launch it is one payment of 29 EUR: no subscription, no account, just a key.',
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
        q: 'Can I leave the list?',
        a: 'Yes. Message [@dev_coma](https://x.com/dev_coma) on X to unsubscribe or ask for your email to be deleted.',
      },
    ],
  },
  es: {
    title: 'Creator, en desarrollo',
    description:
      'Creator, en desarrollo: ampliar con IA a 4×, IA en lotes y ruido con IA a tamaño completo. 29 EUR una vez. Sin suscripción ni cuenta: una clave.',
    h1: 'Un pago, una clave, todos tus dispositivos',
    lead: 'Lightframes Creator es una compra única prevista. Recibes una clave, la pegas en el editor de tu ordenador, móvil o tableta, y desbloquea ampliar con IA a 4×, la IA en lotes enteros y la reducción de ruido con IA a tamaño completo. Está en desarrollo. Ahora no se cobra nada.',
    flag: 'En desarrollo',
    price: '29 EUR, un solo pago. Sin suscripción ni cuenta: solo una clave. Precio de primeros usuarios.',
    notCharged: 'Reservar una plaza no te cobra nada. Solo añade tu correo a la lista de espera.',
    formAnchor: 'reservar',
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
      { icon: 'batch', text: 'IA en lotes enteros: ampliar y reducir el ruido de muchas fotos a la vez', now: true },
      { icon: 'denoise', text: 'Reducción de ruido con IA a tamaño completo, con intensidad ajustable', now: true },
      { icon: 'brand', text: 'Kit de marca: tu logo, marca de agua, colores y plantillas de exportación' },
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
    formTitle: 'Reservar una plaza',
    steps: [
      'Dejas tu correo.',
      'Te escribimos cuando Creator se lance, con tu precio de primeros usuarios.',
      'Ahora no se cobra nada y puedes salir de la lista cuando quieras.',
    ],
    emailLabel: 'Correo',
    emailPlaceholder: 'tu@correo.com',
    offer: { name: 'Creator', amount: '29', unit: 'EUR, un solo pago', note: 'Sin suscripción y sin cuenta. Recibes una clave y la pegas en el editor.', badge: 'Primeros usuarios' },
    consentBefore: 'Acepto que Lightframes guarde mi correo con Resend para avisarme cuando se lance Creator. ',
    privacyLabel: 'Política de privacidad',
    submit: 'Reservar mi plaza',
    pending: 'Guardando…',
    success: 'Estás en la lista. Te escribiremos cuando Creator se lance. No se ha cobrado nada.',
    messages: {
      invalid: 'Escribe un correo válido.',
      consent: 'Acepta la política de privacidad para apuntarte.',
      unavailable: 'La lista de espera no está disponible ahora. Prueba más tarde.',
      failed: 'No hemos podido guardar tu correo. Prueba de nuevo en un momento.',
      rate: 'Demasiados intentos. Espera un minuto y vuelve a probar.',
      browser: 'Este navegador no puede enviar el formulario. Escríbenos por X a @dev_coma y te apuntamos.',
    },
    noscript: 'Hace falta JavaScript para apuntarte. También puedes escribir a @dev_coma en X.',
    faqTitle: 'Preguntas',
    faq: [
      {
        q: '¿Creator ya está disponible?',
        a: 'No. Está en desarrollo. Reservar una plaza solo añade tu correo a la lista de espera. No se te cobra nada. Cuando salga, será un solo pago de 29 EUR: sin suscripción, sin cuenta, solo una clave.',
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
        q: '¿Puedo salir de la lista?',
        a: 'Sí. Escríbenos por X a [@dev_coma](https://x.com/dev_coma) para darte de baja o pedir que borremos tu correo.',
      },
    ],
  },
} as const
