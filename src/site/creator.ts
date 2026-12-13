import type { Lang } from './i18n'

export const creatorPath = {
  en: '/creator',
  es: '/es/creator',
} as const satisfies Record<Lang, string>

export const creatorAlternates = {
  en: creatorPath.en,
  es: creatorPath.es,
}

export const creatorUpdated = new Date('2026-12-07')

export const creator = {
  en: {
    title: 'Creator, in development',
    description:
      'Lightframes Creator is in development: sync presets and templates across devices. Early adopter price, 4.99 EUR/month or 39 EUR/year. Nothing is charged now.',
    h1: 'Your creative workflow, everywhere',
    lead: 'Lightframes Creator is a planned paid plan to keep your XMP presets, .cube LUTs and templates with you on every device. It is in development. Nothing is charged now.',
    flag: 'In development',
    price: '4.99 EUR/month or 39 EUR/year, early adopter price.',
    notCharged: 'Reserving a spot does not charge you. It only adds your email to the waitlist.',
    formAnchor: 'reserve',
    visual: {
      label: 'Illustration: the same preset library and the same look on a computer and on a phone',
      caption: 'Illustration of the planned sync. The looks come from the free Lightframes pack.',
      panel: 'Presets',
      synced: 'Synced',
    },
    includedTitle: "What's included (planned)",
    included: [
      { icon: 'sync', text: 'Sync of your XMP presets and .cube LUTs across devices' },
      { icon: 'library', text: 'Personal style library' },
      { icon: 'export', text: 'Reusable export templates' },
      { icon: 'carousel', text: 'Instagram carousel templates' },
      { icon: 'brand', text: 'Brand settings' },
      { icon: 'updates', text: 'New templates and updates' },
      { icon: 'noads', text: 'No ads in the editor, on every device' },
    ],
    promisesTitle: 'What stays the same',
    promises: [
      'Original photos never leave your device.',
      'The cloud would store only presets, settings and templates.',
      'The free editor keeps working with no account, as today.',
      'No uploads.',
    ],
    flow: {
      device: 'Your device',
      cloud: 'Creator cloud (planned)',
      photos: 'Original photos',
      stay: 'Stay here',
      styles: 'Presets, settings and templates',
      sync: 'Sync',
      none: 'No photos',
      only: 'Only this syncs',
      carouselTemplate: 'Carousel template',
    },
    formTitle: 'Reserve a spot',
    steps: [
      'Leave your email and the plan you are interested in.',
      'We email you when Creator launches.',
      'Nothing is charged now, and you can leave the list whenever you want.',
    ],
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    planLegend: 'Plan you are interested in',
    monthly: 'Monthly, 4.99 EUR',
    yearly: 'Yearly, 39 EUR',
    plans: {
      monthly: { name: 'Monthly', amount: '4.99', unit: 'EUR / month', note: '59.88 EUR over a year' },
      yearly: { name: 'Yearly', amount: '39', unit: 'EUR / year', note: 'Works out at 3.25 EUR a month', badge: 'Save 35%' },
    },
    consentBefore: 'I agree to Lightframes storing my email and plan choice with Resend so they can tell me when Creator launches. ',
    privacyLabel: 'Privacy policy',
    submit: 'Reserve my spot',
    pending: 'Saving…',
    success: "You're on the list. We'll email you when Creator launches. Nothing has been charged.",
    messages: {
      invalid: 'Enter a valid email address.',
      plan: 'Choose monthly or yearly.',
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
        a: 'No. It is in development. Reserving a spot only adds your email to the waitlist. You will not be charged.',
      },
      {
        q: 'Will my photos be uploaded?',
        a: 'No. Original photos stay on your device. A future cloud would store only presets, settings and templates. No uploads.',
      },
      {
        q: 'What happens to the free editor?',
        a: 'It keeps working with no account, as it does today.',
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
      'Creator está en desarrollo: sincroniza presets y plantillas entre dispositivos. Precio de primeros usuarios, 4,99 EUR/mes o 39 EUR/año. Ahora no se cobra nada.',
    h1: 'Tu flujo creativo, en todos tus dispositivos',
    lead: 'Lightframes Creator es un plan de pago previsto para llevar tus presets XMP, LUTs .cube y plantillas a todos tus dispositivos. Está en desarrollo. Ahora no se cobra nada.',
    flag: 'En desarrollo',
    price: '4,99 EUR al mes o 39 EUR al año, precio de primeros usuarios.',
    notCharged: 'Reservar una plaza no te cobra nada. Solo añade tu correo a la lista de espera.',
    formAnchor: 'reservar',
    visual: {
      label: 'Ilustración: la misma biblioteca de presets y el mismo look en un ordenador y en un móvil',
      caption: 'Ilustración de la sincronización prevista. Los looks son del pack gratuito de Lightframes.',
      panel: 'Presets',
      synced: 'Sincronizado',
    },
    includedTitle: 'Qué incluye (previsto)',
    included: [
      { icon: 'sync', text: 'Sincronización de tus presets XMP y LUTs .cube entre dispositivos' },
      { icon: 'library', text: 'Biblioteca personal de estilos' },
      { icon: 'export', text: 'Plantillas de exportación reutilizables' },
      { icon: 'carousel', text: 'Plantillas de carrusel para Instagram' },
      { icon: 'brand', text: 'Ajustes de marca' },
      { icon: 'updates', text: 'Plantillas nuevas y actualizaciones' },
      { icon: 'noads', text: 'Editor sin anuncios, en todos tus dispositivos' },
    ],
    promisesTitle: 'Qué no cambia',
    promises: [
      'Las fotos originales no salen de tu dispositivo.',
      'La nube guardaría solo presets, ajustes y plantillas.',
      'El editor gratis sigue funcionando sin cuenta, como ahora.',
      'Sin subir nada.',
    ],
    flow: {
      device: 'Tu dispositivo',
      cloud: 'Nube de Creator (prevista)',
      photos: 'Fotos originales',
      stay: 'Se quedan aquí',
      styles: 'Presets, ajustes y plantillas',
      sync: 'Se sincronizan',
      none: 'Ninguna foto',
      only: 'Solo esto se sincroniza',
      carouselTemplate: 'Plantilla de carrusel',
    },
    formTitle: 'Reservar una plaza',
    steps: [
      'Dejas tu correo y el plan que te interesa.',
      'Te escribimos cuando Creator se lance.',
      'Ahora no se cobra nada y puedes salir de la lista cuando quieras.',
    ],
    emailLabel: 'Correo',
    emailPlaceholder: 'tu@correo.com',
    planLegend: 'Plan que te interesa',
    monthly: 'Mensual, 4,99 EUR',
    yearly: 'Anual, 39 EUR',
    plans: {
      monthly: { name: 'Mensual', amount: '4,99', unit: 'EUR / mes', note: '59,88 EUR en un año' },
      yearly: { name: 'Anual', amount: '39', unit: 'EUR / año', note: 'Equivale a 3,25 EUR al mes', badge: 'Ahorra un 35 %' },
    },
    consentBefore:
      'Acepto que Lightframes guarde mi correo y el plan elegido con Resend para avisarme cuando se lance Creator. ',
    privacyLabel: 'Política de privacidad',
    submit: 'Reservar mi plaza',
    pending: 'Guardando…',
    success: 'Estás en la lista. Te escribiremos cuando Creator se lance. No se ha cobrado nada.',
    messages: {
      invalid: 'Escribe un correo válido.',
      plan: 'Elige mensual o anual.',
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
        a: 'No. Está en desarrollo. Reservar una plaza solo añade tu correo a la lista de espera. No se te cobra nada.',
      },
      {
        q: '¿Se suben mis fotos?',
        a: 'No. Las fotos originales se quedan en tu dispositivo. Una nube futura guardaría solo presets, ajustes y plantillas. Sin subir nada.',
      },
      {
        q: '¿Qué pasa con el editor gratis?',
        a: 'Sigue funcionando sin cuenta, igual que ahora.',
      },
      {
        q: '¿Puedo salir de la lista?',
        a: 'Sí. Escríbenos por X a [@dev_coma](https://x.com/dev_coma) para darte de baja o pedir que borremos tu correo.',
      },
    ],
  },
} as const
