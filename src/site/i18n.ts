export const LANGS = ['en', 'es'] as const
export type Lang = (typeof LANGS)[number]
export const DEFAULT_LANG: Lang = 'en'

export const LOCALES: Record<Lang, string> = { en: 'en_US', es: 'es_ES' }

/** Localized section roots. Collection entries add their own `slug` under these. */
const SECTIONS = {
  home: { en: '/', es: '/es' },
  tools: { en: '/tools', es: '/es/herramientas' },
  blog: { en: '/blog', es: '/es/blog' },
  faq: { en: '/faq', es: '/es/preguntas-frecuentes' },
  gear: { en: '/gear', es: '/es/equipo' },
  pages: { en: '', es: '/es' },
  compare: { en: '/compare', es: '/es/comparar' },
  platforms: { en: '/for', es: '/es/para' },
} satisfies Record<string, Record<Lang, string>>

export type Section = keyof typeof SECTIONS

/** English editor. Spanish UI is the same app at `editorPath('es')`. */
export const EDITOR_PATH = '/editor'

export function editorPath(lang: Lang): string {
  return lang === 'es' ? '/es/editor' : EDITOR_PATH
}

export function href(section: Section, lang: Lang, slug?: string): string {
  const root = SECTIONS[section][lang]
  return slug ? `${root}/${slug}` : root || '/'
}

/** Same route in every language, for static sections (home, tools index, faq…). */
export function sectionAlternates(section: Section): Record<Lang, string> {
  return Object.fromEntries(LANGS.map((lang) => [lang, href(section, lang)])) as Record<Lang, string>
}

/** Collection ids look like "es/raw-editor": the folder is the language. */
export function langOf(id: string): Lang {
  const lang = id.split('/')[0]
  return (LANGS as readonly string[]).includes(lang) ? (lang as Lang) : DEFAULT_LANG
}

export function formatDate(date: Date, lang: Lang): string {
  return date.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const ui = {
  en: {
    langName: 'English',
    ogImageAlt: 'Lightframes, the free photo editor that runs in your browser',
    skip: 'Skip to content',
    nav: { tools: 'Tools', blog: 'Blog', faq: 'FAQ', gear: 'Gear', about: 'About', creator: 'Creator' },
    openEditor: 'Open the editor',
    openEditorShort: 'Open editor',
    starGithub: 'Star on GitHub',
    home: 'Home',
    tools: 'Tools',
    blog: 'Blog',
    footer: {
      tagline: 'The open-source photo editor that stays on your device.',
      tools: 'Tools',
      resources: 'Resources',
      project: 'Project',
      changelog: 'Changelog',
      github: 'Source on GitHub',
      donate: 'Buy me a coffee',
      privacy: 'Privacy',
      cookies: 'Cookies',
      terms: 'Legal notice & terms',
      affiliate:
        'Some gear links are Amazon affiliate links: as an Amazon Associate, Lightframes earns from qualifying purchases.',
    },
    tool: {
      steps: 'How to do it',
      faq: 'Questions',
      related: 'More tools',
      updated: 'Updated',
      free: 'Free, no account, nothing uploaded',
    },
    blogIndex: {
      title: 'Photo editing guides',
      description: 'Practical guides to editing photos in the browser: RAW, presets, batch edits, carousels and more.',
      h1: 'Guides',
      lead: 'How-tos for editing photos on your own device, written alongside the editor.',
      empty: 'The first guides are on their way.',
      rss: 'RSS feed',
    },
    post: {
      published: 'Published',
      updated: 'Updated',
      tryIt: 'Try it in Lightframes',
      faq: 'Common questions',
    },
    toolsIndex: {
      title: 'Free online photo editing tools',
      description:
        'Every Lightframes tool in one place: RAW editing, batch edits, presets, LUTs, background removal, object removal, upscaling, carousels and collages.',
      h1: 'Tools',
      lead: 'Each tool is part of the same editor. Open it once and everything runs locally in your browser.',
    },
    compareIndex: {
      title: 'Compare free photo editors',
      description:
        'Pairwise comparisons of Lightframes with darktable, Photopea and Lightroom: price, where each runs, RAW, presets, LUTs, AI, privacy and batch.',
      h1: 'Comparisons',
      lead: 'Each page answers one comparison: who should use Lightframes, and who should use the other editor. The longer roundup of free Lightroom alternatives stays on the blog.',
      updated: 'Updated',
    },
    platformIndex: {
      title: 'Lightroom alternatives by device',
      description:
        'Free Lightroom alternatives for Chromebook, Mac, Linux and iPad. Lightframes stays in the browser; this index links the page for each device.',
      h1: 'By device',
      lead: 'Lightframes is the same browser editor on every device. These pages say what actually works on a Chromebook, a Mac, Linux and an iPad, including the limits.',
      updated: 'Updated',
    },
    answer: {
      also: 'Also read',
      roundup: 'Free Lightroom alternatives',
      comparisons: 'All comparisons',
      devices: 'By device',
    },
    faqPage: {
      title: 'Frequently asked questions',
      description: 'Answers about Lightframes: price, privacy, RAW formats, exporting, offline use, presets and on-device AI.',
      h1: 'Frequently asked questions',
    },
    gearPage: {
      title: 'Photography gear for editing and backup',
      description:
        'Gear that makes editing and backing up photos easier: SD cards, portable SSDs, card readers, calibrators and lenses.',
      h1: 'Gear',
      lead: 'Things that make shooting, importing and backing up less painful. Links go to Amazon.es.',
      cta: 'See on Amazon',
    },
    notFound: {
      title: 'Page not found',
      h1: 'This page isn’t here',
      body: 'The link may be old or mistyped. The editor and the guides are still where they were.',
      home: 'Go to the home page',
    },
    breadcrumb: 'Breadcrumb',
    langSwitch: 'Leer en español',
    collageExport: {
      exportSize: 'Export size',
      preset1x: '1×',
      preset1xDetail: '1080 px class · base aspect size',
      preset2x: '2×',
      preset2xDetail: '2160 px long edge',
      preset3x: '3×',
      preset3xDetail: '4320 px long edge',
      presetOriginal: 'Original',
      presetOriginalDetail: 'Full photo resolution',
      quality: 'Quality',
      exportThis: 'Export this slide',
      exportAll: 'Export all slides',
      exportCollage: 'Export collage',
      rendering: 'Rendering…',
      sizePerSlide: (w: number, h: number) => `JPEG, ${w} × ${h} px per slide.`,
      canvasLimited:
        'This export is larger than your browser allows, so the size was reduced. Try a lower preset on this device.',
      addPhotosFirst: 'Add photos to the collage first',
      slideEmpty: 'This slide has no photos yet',
      exportedOne: 'Exported 1 image',
      exportedZip: (n: number) => `Exported ${n} slides as a ZIP`,
      exportFailed: 'Export failed',
      exportBar: 'Export',
      sizeAndQuality: 'Size and quality',
      previewSwipe: 'Preview swipe',
      exportSlides: (n: number) => `Export ${n} ${n === 1 ? 'slide' : 'slides'}`,
      seamlessHint: 'Post them in order for a seamless swipe.',
      renderingProgress: (pct: number) => `Rendering… ${pct}%`,
      slidesReady: (n: number) => `${n} ${n === 1 ? 'slide' : 'slides'} ready`,
      imageReady: 'Image ready',
      save: 'Save',
      share: 'Share',
      shareFailed: 'Could not open the share sheet',
      addCarouselPhotos: 'Add photos to the carousel first',
    },
  },
  es: {
    langName: 'Español',
    ogImageAlt: 'Lightframes, el editor de fotos gratis que funciona en el navegador',
    skip: 'Saltar al contenido',
    nav: { tools: 'Herramientas', blog: 'Blog', faq: 'Preguntas', gear: 'Equipo', about: 'Sobre', creator: 'Creator' },
    openEditor: 'Abrir el editor',
    openEditorShort: 'Abrir editor',
    starGithub: 'Dale una estrella en GitHub',
    home: 'Inicio',
    tools: 'Herramientas',
    blog: 'Blog',
    footer: {
      tagline: 'El editor de fotos open source que se queda en tu dispositivo.',
      tools: 'Herramientas',
      resources: 'Recursos',
      project: 'Proyecto',
      changelog: 'Novedades',
      github: 'Código en GitHub',
      donate: 'Invítame a un café',
      privacy: 'Privacidad',
      cookies: 'Cookies',
      terms: 'Aviso legal',
      affiliate:
        'Como Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.',
    },
    tool: {
      steps: 'Cómo hacerlo',
      faq: 'Preguntas',
      related: 'Más herramientas',
      updated: 'Actualizado',
      free: 'Gratis, sin cuenta y sin subir nada',
    },
    blogIndex: {
      title: 'Guías de edición de fotos',
      description:
        'Guías prácticas para editar fotos en el navegador: RAW, presets, edición por lotes, carruseles y más.',
      h1: 'Guías',
      lead: 'Tutoriales para editar fotos en tu propio dispositivo, escritos junto al editor.',
      empty: 'Las primeras guías están en camino.',
      rss: 'Feed RSS',
    },
    post: {
      published: 'Publicado',
      updated: 'Actualizado',
      tryIt: 'Pruébalo en Lightframes',
      faq: 'Preguntas frecuentes',
    },
    toolsIndex: {
      title: 'Herramientas gratis para editar fotos online',
      description:
        'Todas las herramientas de Lightframes: editar RAW, edición por lotes, presets, LUTs, quitar fondos, borrar objetos, ampliar fotos, carruseles y collages.',
      h1: 'Herramientas',
      lead: 'Todas forman parte del mismo editor. Ábrelo una vez y todo se procesa en tu navegador.',
    },
    compareIndex: {
      title: 'Comparar editores de fotos',
      description:
        'Comparativas de Lightframes con darktable, Photopea y Lightroom: precio, dónde funciona, RAW, presets, LUTs, IA, privacidad y edición por lotes.',
      h1: 'Comparativas',
      lead: 'Cada página responde a una sola comparación: para quién encaja Lightframes y para quién encaja el otro editor. El repaso largo de alternativas gratis a Lightroom sigue en el blog.',
      updated: 'Actualizado',
    },
    platformIndex: {
      title: 'Alternativas a Lightroom por equipo',
      description:
        'Alternativas gratis a Lightroom para Chromebook, Mac, Linux e iPad. Lightframes se queda en el navegador; este índice enlaza la página de cada equipo.',
      h1: 'Por equipo',
      lead: 'Lightframes es el mismo editor de navegador en todos los equipos. Estas páginas dicen qué funciona de verdad en un Chromebook, un Mac, Linux y un iPad, límites incluidos.',
      updated: 'Actualizado',
    },
    answer: {
      also: 'También',
      roundup: 'Alternativas gratis a Lightroom',
      comparisons: 'Todas las comparativas',
      devices: 'Por equipo',
    },
    faqPage: {
      title: 'Preguntas frecuentes',
      description:
        'Respuestas sobre Lightframes: precio, privacidad, formatos RAW, exportación, uso sin conexión, presets e IA en el dispositivo.',
      h1: 'Preguntas frecuentes',
    },
    gearPage: {
      title: 'Equipo fotográfico para editar y hacer copias',
      description:
        'Equipo que facilita editar y guardar copias de tus fotos: tarjetas SD, SSD portátiles, lectores, calibradores y objetivos.',
      h1: 'Equipo',
      lead: 'Cosas que hacen más fácil disparar, importar y guardar copias. Los enlaces van a Amazon.es.',
      cta: 'Ver en Amazon',
    },
    notFound: {
      title: 'Página no encontrada',
      h1: 'Esta página no existe',
      body: 'Puede que el enlace sea antiguo o tenga una errata. El editor y las guías siguen en su sitio.',
      home: 'Ir a la página de inicio',
    },
    breadcrumb: 'Ruta de navegación',
    langSwitch: 'Read in English',
    collageExport: {
      exportSize: 'Tamaño de exportación',
      preset1x: '1×',
      preset1xDetail: 'Clase 1080 px · tamaño base del formato',
      preset2x: '2×',
      preset2xDetail: '2160 px en el lado largo',
      preset3x: '3×',
      preset3xDetail: '4320 px en el lado largo',
      presetOriginal: 'Original',
      presetOriginalDetail: 'Resolución completa de la foto',
      quality: 'Calidad',
      exportThis: 'Exportar esta diapositiva',
      exportAll: 'Exportar todas',
      exportCollage: 'Exportar collage',
      rendering: 'Generando…',
      sizePerSlide: (w: number, h: number) => `JPEG, ${w} × ${h} px por diapositiva.`,
      canvasLimited:
        'Esta exportación supera el límite del navegador; se ha reducido el tamaño. Prueba un preset más bajo en este dispositivo.',
      addPhotosFirst: 'Añade fotos al collage primero',
      slideEmpty: 'Esta diapositiva aún no tiene fotos',
      exportedOne: '1 imagen exportada',
      exportedZip: (n: number) => `${n} diapositivas exportadas en un ZIP`,
      exportFailed: 'Error al exportar',
      exportBar: 'Exportar',
      sizeAndQuality: 'Tamaño y calidad',
      previewSwipe: 'Previsualizar',
      exportSlides: (n: number) => `Exportar ${n} ${n === 1 ? 'diapositiva' : 'diapositivas'}`,
      seamlessHint: 'Publícalas en orden para un desliz continuo.',
      renderingProgress: (pct: number) => `Generando… ${pct} %`,
      slidesReady: (n: number) => `${n} ${n === 1 ? 'diapositiva lista' : 'diapositivas listas'}`,
      imageReady: 'Imagen lista',
      save: 'Guardar',
      share: 'Compartir',
      shareFailed: 'No se ha podido abrir la hoja para compartir',
      addCarouselPhotos: 'Añade fotos al carrusel primero',
    },
  },
} as const

export type Ui = (typeof ui)[Lang]
