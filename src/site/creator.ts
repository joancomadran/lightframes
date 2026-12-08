import type { Lang } from './i18n'

export const creatorPath = {
  en: '/creator',
  es: '/es/creator',
} as const satisfies Record<Lang, string>

export const creatorAlternates = {
  en: creatorPath.en,
  es: creatorPath.es,
}

export const creatorUpdated = new Date('2026-12-08')

/**
 * The offer under test, in one place: change a price or the look count here and every
 * line of both pages follows. Nothing is on sale yet; reserving stores an email only.
 */
export const creatorOffer = {
  looks: 24,
  reservePrice: 19,
  launchPrice: 29,
  /** The free-pack look the hero viewer shows. It is labelled as a free look on the page. */
  sampleLook: 'golden-hour-glow',
} as const

const { looks, reservePrice, launchPrice } = creatorOffer

export const creator = {
  en: {
    title: 'Creator Pack, reserve the early price',
    description: `Creator Pack: ${looks} looks as XMP presets and .cube LUTs. One payment of ${reservePrice} EUR for people on the list, no subscription. Nothing is charged now.`,
    flag: 'Reservations open · nothing charged now',
    h1: `${looks} looks for your photos and videos. Pay once.`,
    lead: `The Creator Pack brings ${looks} original looks made from real RAW photos, each as an XMP preset and a .cube LUT. Use them in Lightframes, Lightroom, Camera Raw or your video editor. A ZIP you keep, with no subscription and no account.`,
    priceNow: `${reservePrice} €`,
    priceNowNote: 'one payment, for people on the list',
    priceLater: `${launchPrice} € after launch`,
    cta: `Reserve the ${reservePrice} € price`,
    ctaNote: 'Only your email. You pay nothing until the pack is ready, and only if you want it.',
    compareLabel: 'Drag to compare the photo before and after the look',
    beforeLabel: 'Before',
    sampleNote: (name: string) => `Shown: ${name}, one of the 8 free looks. The pack follows the same method.`,
    beforeAlt: 'Sample photo of a pagoda before any look',
    afterAlt: (name: string) => `The same photo with the ${name} look`,
    includedTitle: "What's in the pack",
    included: [
      {
        title: `${looks} looks, in two formats`,
        text: 'Each look as an .xmp preset for photos and a .cube LUT for video, so stills and clips match.',
      },
      {
        title: 'Made from real RAWs',
        text: 'Tuned on portraits, streets at night and landscapes, not on one test photo.',
      },
      {
        title: 'Works where you already edit',
        text: 'Lightframes, Lightroom, Camera Raw, DaVinci Resolve, Premiere, Final Cut and any app that opens LUTs.',
      },
      {
        title: 'Personal and commercial use',
        text: 'Use the looks in your own posts and in client work. The only thing you cannot do is resell or share the files.',
      },
    ],
    tryTitle: 'Try the style today, for free',
    tryText: 'The 8 looks of the free pack are made the same way. If they suit your photos, the Creator Pack is for you.',
    tryLink: 'See the free pack',
    stepsTitle: 'How it works',
    steps: [
      { title: 'Reserve', text: `Leave your email. It is free and holds the ${reservePrice} € price for you.` },
      { title: 'We email you', text: 'One email when the pack is ready, with the reserved price. No newsletter.' },
      { title: 'Pay once, download', text: 'If you still want it, you pay once and download the ZIP. No account to create.' },
    ],
    promisesTitle: "What doesn't change",
    promises: [
      'The editor stays free, with no account.',
      'Your photos never leave your device. No uploads.',
      'No subscription: the pack is yours.',
    ],
    formTitle: `Reserve the ${reservePrice} € price`,
    emailLabel: 'Email',
    consentBefore: 'I agree to Lightframes storing my email with Resend to tell me when the Creator Pack is ready. ',
    privacyLabel: 'Privacy policy',
    submit: 'Reserve my price',
    pending: 'Saving…',
    success: `Done. Your ${reservePrice} € price is reserved and we'll email you when the pack is ready. Nothing has been charged.`,
    messages: {
      invalid: 'Enter a valid email address.',
      consent: 'Please agree to the privacy policy to reserve.',
      unavailable: "Reservations aren't available right now. Please try again later.",
      failed: "We couldn't save your email. Please try again in a moment.",
      rate: 'Too many attempts. Please wait a minute and try again.',
      browser: "This browser can't send the form. Message @dev_coma on X and we'll add you.",
    },
    noscript: 'JavaScript is required to reserve. You can also message @dev_coma on X.',
    faqTitle: 'Questions',
    faq: [
      {
        q: 'Can I buy it now?',
        a: 'Not yet. The pack is being made. Reserving only stores your email and holds the early price. You are not charged.',
      },
      {
        q: 'How is it different from the free pack?',
        a: `The free pack has 8 looks under CC0. The Creator Pack has ${looks}, covers more kinds of light and subjects, and you can use it in client work.`,
      },
      {
        q: 'Will my photos be uploaded?',
        a: 'No. The pack is a set of files you download. Lightframes edits your photos on your device. No uploads.',
      },
      {
        q: 'Can I leave the list?',
        a: 'Yes. Message [@dev_coma](https://x.com/dev_coma) on X to unsubscribe or ask for your email to be deleted.',
      },
    ],
  },
  es: {
    title: 'Creator Pack, reserva el precio de salida',
    description: `Creator Pack de Lightframes: ${looks} looks en presets XMP y LUTs .cube. Un solo pago de ${reservePrice} EUR para quien reserve, sin suscripción. Ahora no se cobra nada.`,
    flag: 'Reservas abiertas · ahora no se cobra nada',
    h1: `${looks} looks para tus fotos y vídeos. Pagas una vez.`,
    lead: `El Creator Pack trae ${looks} looks originales hechos a partir de fotos RAW reales, cada uno como preset XMP y como LUT .cube. Úsalos en Lightframes, Lightroom, Camera Raw o tu editor de vídeo. Un ZIP que te quedas, sin suscripción y sin cuenta.`,
    priceNow: `${reservePrice} €`,
    priceNowNote: 'un solo pago, para quien esté en la lista',
    priceLater: `${launchPrice} € después del lanzamiento`,
    cta: `Reservar el precio de ${reservePrice} €`,
    ctaNote: 'Solo tu correo. No pagas nada hasta que el pack esté listo, y solo si lo quieres.',
    compareLabel: 'Arrastra para comparar la foto antes y después del look',
    beforeLabel: 'Antes',
    sampleNote: (name: string) => `En la imagen: ${name}, uno de los 8 looks gratis. El pack sigue el mismo método.`,
    beforeAlt: 'Foto de ejemplo de una pagoda sin ningún look',
    afterAlt: (name: string) => `La misma foto con el look ${name}`,
    includedTitle: 'Qué trae el pack',
    included: [
      {
        title: `${looks} looks, en dos formatos`,
        text: 'Cada look como preset .xmp para fotos y como LUT .cube para vídeo, para que fotos y clips casen.',
      },
      {
        title: 'Hechos con RAW reales',
        text: 'Ajustados en retratos, calles de noche y paisajes, no en una sola foto de prueba.',
      },
      {
        title: 'Funcionan donde ya editas',
        text: 'Lightframes, Lightroom, Camera Raw, DaVinci Resolve, Premiere, Final Cut y cualquier app que abra LUTs.',
      },
      {
        title: 'Uso personal y comercial',
        text: 'Usa los looks en tus publicaciones y en trabajos para clientes. Lo único que no puedes es revender ni compartir los archivos.',
      },
    ],
    tryTitle: 'Prueba el estilo hoy, gratis',
    tryText: 'Los 8 looks del pack gratis están hechos igual. Si te gustan en tus fotos, el Creator Pack es para ti.',
    tryLink: 'Ver el pack gratis',
    stepsTitle: 'Cómo funciona',
    steps: [
      { title: 'Reserva', text: `Deja tu correo. Es gratis y te guarda el precio de ${reservePrice} €.` },
      { title: 'Te escribimos', text: 'Un correo cuando el pack esté listo, con el precio reservado. Sin newsletter.' },
      { title: 'Pagas una vez y descargas', text: 'Si lo sigues queriendo, pagas una vez y descargas el ZIP. Sin crear cuenta.' },
    ],
    promisesTitle: 'Qué no cambia',
    promises: [
      'El editor sigue siendo gratis y sin cuenta.',
      'Tus fotos no salen de tu dispositivo. Sin subir nada.',
      'Sin suscripción: el pack es tuyo.',
    ],
    formTitle: `Reserva el precio de ${reservePrice} €`,
    emailLabel: 'Correo',
    consentBefore: 'Acepto que Lightframes guarde mi correo con Resend para avisarme cuando el Creator Pack esté listo. ',
    privacyLabel: 'Política de privacidad',
    submit: 'Reservar mi precio',
    pending: 'Guardando…',
    success: `Hecho. Tu precio de ${reservePrice} € está reservado y te escribiremos cuando el pack esté listo. No se ha cobrado nada.`,
    messages: {
      invalid: 'Escribe un correo válido.',
      consent: 'Acepta la política de privacidad para reservar.',
      unavailable: 'Las reservas no están disponibles ahora. Prueba más tarde.',
      failed: 'No hemos podido guardar tu correo. Prueba de nuevo en un momento.',
      rate: 'Demasiados intentos. Espera un minuto y vuelve a probar.',
      browser: 'Este navegador no puede enviar el formulario. Escríbenos por X a @dev_coma y te apuntamos.',
    },
    noscript: 'Hace falta JavaScript para reservar. También puedes escribir a @dev_coma en X.',
    faqTitle: 'Preguntas',
    faq: [
      {
        q: '¿Puedo comprarlo ya?',
        a: 'Todavía no. El pack se está preparando. Reservar solo guarda tu correo y te mantiene el precio de salida. No se te cobra nada.',
      },
      {
        q: '¿En qué se diferencia del pack gratis?',
        a: `El pack gratis tiene 8 looks con licencia CC0. El Creator Pack tiene ${looks}, cubre más tipos de luz y de temas, y puedes usarlo en trabajos para clientes.`,
      },
      {
        q: '¿Se suben mis fotos?',
        a: 'No. El pack son archivos que descargas. Lightframes edita tus fotos en tu dispositivo. Sin subir nada.',
      },
      {
        q: '¿Puedo salir de la lista?',
        a: 'Sí. Escríbenos por X a [@dev_coma](https://x.com/dev_coma) para darte de baja o pedir que borremos tu correo.',
      },
    ],
  },
} as const
