import type { Lang } from './i18n'
import { FREE_PACK_LOOKS, FREE_PACK_LICENSE } from '../lib/freePackPresets'
import { FILM_PACK_LOOKS } from '../lib/filmPackPresets'

export const freePresetsPackPath = {
  en: '/free-presets-luts',
  es: '/es/presets-luts-gratis',
} as const satisfies Record<Lang, string>

export const freePresetsPackAlternates = {
  en: freePresetsPackPath.en,
  es: freePresetsPackPath.es,
}

export const freePresetsPackUpdated = new Date('2026-12-19')

export const freePresetsPackZipUrl = '/downloads/lightframes-free-presets-luts.zip'

function lookFiles(id: string) {
  const base = `/downloads/free-presets-pack/${id}/${id}`
  return {
    xmp: `${base}.xmp`,
    cube: `${base}.cube`,
    preview: `${PREVIEWS}/${id}.jpg`,
    thumb: `${PREVIEWS}/${id}-thumb.jpg`,
  }
}

/** Stills drawn by scripts/build-free-pack.mjs: the viewer pair and the picker thumbs. */
const PREVIEWS = '/site/looks/free-pack'
export const freePresetsPackPreview = { width: 960, height: 1439 } as const
export const freePresetsPackThumb = { width: 280, height: 350 } as const

export const freePresetsPack = {
  en: {
    title: 'Free Presets & LUTs Pack: CC0, No Upload',
    description:
      'Download eight original photo looks as Lightroom-compatible .xmp presets and .cube 3D LUTs. Free, CC0, and try them in Lightframes in your browser with no uploads.',
    h1: 'Free presets & LUTs pack',
    lead:
      'Yes: you can download eight original creative looks for free, each as a Lightroom-compatible .xmp preset and a .cube 3D LUT. They were built for Lightframes, released under CC0, and you can apply them in the browser without uploading your photos.',
    license: `License: ${FREE_PACK_LICENSE}. Use, remix and share without attribution.`,
    zipLabel: 'Download the full pack (ZIP)',
    zipUrl: freePresetsPackZipUrl,
    sampleBefore: `${PREVIEWS}/before.jpg`,
    sampleBeforeAlt: 'Sample photo of a pagoda before any preset',
    sampleAfterAlt: (look: string) => `The same photo with the ${look} look`,
    beforeLabel: 'Before',
    looksTitle: 'The eight looks',
    filmTitle: 'Film Pack',
    filmLead: 'Twelve original film looks for warm, cool, portrait and black and white. Preview them in the editor. The pack is 9 €, one-time payment, and included with Creator.',
    filmCta: 'Open the Film Pack in the editor',
    filmLooks: FILM_PACK_LOOKS.map((look) => ({
      id: look.id,
      name: look.name,
      preview: `/site/looks/film-pack/${look.id}-thumb.jpg`,
      editorUrl: `/editor?look=${look.id}`,
    })),
    compareLabel: 'Drag to compare the photo before and after the look',
    tryLabel: 'Try it in Lightframes',
    downloadXmp: 'Download .xmp',
    downloadCube: 'Download .cube',
    looks: FREE_PACK_LOOKS.map((look) => ({
      id: look.id,
      name: look.name,
      description: look.description,
      ...lookFiles(look.id),
      editorUrl: `/editor?look=${look.id}`,
    })),
    howTitle: 'How to use the files',
    how: [
      {
        name: 'In Lightframes (no upload)',
        text: 'Click “Try it in Lightframes” for a look, open your own photo, and the preset is applied on your device. You can also import the .xmp or .cube from Presets → Import.',
      },
      {
        name: 'In Lightroom or Camera Raw (compatibility)',
        text: 'Import the .xmp develop preset into Lightroom Classic, Lightroom, or Camera Raw as an alternative workflow. Camera profiles and local edits in other presets are not included in these files.',
      },
      {
        name: 'In other apps with LUT support',
        text: 'Load the .cube file in any editor that reads 3D LUTs. Size is 33×33×33.',
      },
    ],
    faq: [
      {
        q: 'Can I use these presets and LUTs commercially?',
        a: `Yes. The pack is released under ${FREE_PACK_LICENSE}. You can use, remix and share the files, including in client and commercial work, without attribution.`,
      },
      {
        q: 'What is the difference between the .xmp and the .cube file?',
        a: 'Each look ships as both. The .xmp is a Camera Raw develop preset: exposure, contrast, white balance, presence, colour grading, sharpening, noise reduction, vignette and grain. The .cube is a 33x33x33 3D LUT sampled from a documented sRGB transform of the same look. In Lightframes, Try it in Lightframes applies the full look definition, including HSL on Sage Garden and Ember Portrait. Those HSL values are not written into the downloadable .xmp or .cube files.',
      },
      {
        q: 'Which apps can open these files?',
        a: 'Lightframes imports both the .xmp and the .cube. Lightroom Classic, Lightroom and Adobe Camera Raw import the .xmp develop preset. Photoshop can apply the .cube with a Color Lookup adjustment layer, and DaVinci Resolve can apply the .cube as a 3D LUT. Lightroom and Camera Raw are trademarks of Adobe. Lightframes is not affiliated with Adobe.',
      },
      {
        q: 'How do I batch-apply a look in Lightframes?',
        a: 'Open the photos, select them in the filmstrip, then click the look in Presets. Every selected photo receives the preset at the Intensity showing at that click. You can also copy edits and paste them onto the selection, then export JPEG, PNG or WebP. Several files download as one ZIP. Photos never leave your device.',
      },
      {
        q: 'Are my photos uploaded?',
        a: 'No. Downloads are static files from lightframes.si. Editing happens locally in your browser, and photos never leave your device.',
      },
    ],
    relatedTitle: 'Related',
    related: [
      { label: 'Photo presets in Lightframes', path: '/tools/photo-presets' },
      { label: 'Use .xmp presets without Lightroom', path: '/xmp-presets-without-lightroom' },
      { label: 'Apply .cube LUTs', path: '/tools/apply-lut-to-photo' },
    ],
    guideTitle: 'Look-by-look guide',
    guideLead:
      'Each look is an original grade defined in this repository. Use the table to pick a starting point, then download the matching .xmp and .cube files or open the look in the editor. Every .cube in this pack uses LUT_3D_SIZE 33, so the table is 33x33x33 samples.',
    guideHeaders: ['Look', 'What it does', 'Suits', 'Files'],
    guideRows: [
      {
        name: 'Coastal Mist',
        does: 'Cools the frame, lifts shadows and softens highlights for overcast seaside light.',
        suits: 'Fog, harbours, muted travel frames and cloudy daylight.',
        files: 'coastal-mist.xmp and coastal-mist.cube',
      },
      {
        name: 'Golden Hour Glow',
        does: 'Warms the midtones toward amber, holds highlight rolloff and adds light grain.',
        suits: 'Sunset streets, warm portraits and late-day outdoor photos.',
        files: 'golden-hour-glow.xmp and golden-hour-glow.cube',
      },
      {
        name: 'Ink Stone',
        does: 'Turns the photo monochrome with high contrast, deep blacks, clarity, grain and a vignette.',
        suits: 'Architecture, street scenes and graphic black-and-white frames.',
        files: 'ink-stone.xmp and ink-stone.cube',
      },
      {
        name: 'Sage Garden',
        does: 'Mutes greens, softens contrast and cools the white balance for botanical colour.',
        suits: 'Plants, parks, gardens and quiet nature scenes.',
        files: 'sage-garden.xmp and sage-garden.cube',
      },
      {
        name: 'Rose Fade',
        does: 'Fades contrast, lifts blacks, tints shadows pink and adds film grain.',
        suits: 'Portraits, lifestyle photos and soft indoor light.',
        files: 'rose-fade.xmp and rose-fade.cube',
      },
      {
        name: 'Midnight City',
        does: 'Pushes shadows toward teal and highlights toward amber, with extra contrast for night scenes.',
        suits: 'City nights, neon streets and mixed artificial light.',
        files: 'midnight-city.xmp and midnight-city.cube',
      },
      {
        name: 'Ember Portrait',
        does: 'Warms skin tones, holds highlights and adds sharpening with light noise reduction.',
        suits: 'Portraits and close-ups that need a warm, finished grade.',
        files: 'ember-portrait.xmp and ember-portrait.cube',
      },
      {
        name: 'Silver Rain',
        does: 'Cools and desaturates the frame, lifts exposure and keeps a high-key, wet-day look.',
        suits: 'Rain, snow, fog and pale winter light.',
        files: 'silver-rain.xmp and silver-rain.cube',
      },
    ],
    importTitle: 'How to import the files',
    importLead:
      'Keep the download buttons above for a single look, or take the ZIP if you want all eight. The steps below cover Lightframes first, then the Adobe apps for the .xmp presets, then Photoshop and DaVinci Resolve for the .cube LUTs.',
    adobeNote:
      'Lightroom, Camera Raw and Photoshop are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe.',
    importApps: [
      {
        name: 'Lightframes',
        steps: [
          'Open the editor and load JPEG, PNG, WebP, HEIC or camera RAW photos. Nothing is uploaded.',
          'Click Try it in Lightframes on a look, or open Presets, click Import and choose the .xmp or .cube file.',
          'Click the preset, then set Intensity from 0 to 100%. Select several photos in the filmstrip to apply the same look to the whole selection.',
          'Export JPEG, PNG or WebP. A multi-photo export downloads as one ZIP.',
        ],
      },
      {
        name: 'Adobe Lightroom and Camera Raw (.xmp)',
        steps: [
          'Unzip the pack if you downloaded the ZIP. Each look folder contains one .xmp develop preset.',
          'In Lightroom Classic, choose File > Import Develop Profiles and Presets and select the .xmp files or the ZIP.',
          'In Lightroom on the desktop, choose File > Import Profiles & Presets, or use Import Presets from the Presets panel.',
          'In Camera Raw, Import Profiles and Presets accepts a ZIP. For a single .xmp, copy the file into the Camera Raw Settings folder, then apply it from the Presets panel.',
        ],
      },
      {
        name: 'Adobe Photoshop',
        steps: [
          'To use the develop preset, open the photo in Camera Raw or Filter > Camera Raw Filter, then apply the imported .xmp from Presets.',
          'To use the LUT, convert the document to RGB if needed, add a Color Lookup adjustment layer, and choose Load 3D LUT for the .cube file.',
          'Lower the Color Lookup layer opacity if the grade is too strong.',
        ],
      },
      {
        name: 'DaVinci Resolve (.cube)',
        steps: [
          'Copy the .cube files into the Resolve LUT folder, then refresh the LUT list in Preferences.',
          'Put the photo on a timeline, open the Color page, and apply the 3D LUT on a node or from the LUT browser.',
          'These pack LUTs are 33x33x33 display-referred grades for photos, not camera log conversion LUTs.',
        ],
      },
    ],
  },
  es: {
    title: 'Pack gratis de presets y LUTs — CC0, sin subir nada',
    description:
      'Descarga ocho looks originales en presets .xmp compatibles con Lightroom y LUTs .cube. Gratis, CC0, y pruébalos en Lightframes en el navegador sin subir fotos.',
    h1: 'Pack gratis de presets y LUTs',
    lead:
      'Sí: puedes descargar gratis ocho looks creativos originales, cada uno como preset .xmp compatible con Lightroom y LUT .cube 3D. Están hechos para Lightframes, publicados bajo CC0, y puedes aplicarlos en el navegador sin subir tus fotos.',
    license: `Licencia: ${FREE_PACK_LICENSE}. Úsalos, remíxalos y compártelos sin atribución.`,
    zipLabel: 'Descargar el pack completo (ZIP)',
    zipUrl: freePresetsPackZipUrl,
    sampleBefore: `${PREVIEWS}/before.jpg`,
    sampleBeforeAlt: 'Foto de ejemplo de una pagoda antes del preset',
    sampleAfterAlt: (look: string) => `La misma foto con el look ${look}`,
    beforeLabel: 'Antes',
    looksTitle: 'Los ocho looks',
    filmTitle: 'Pack Film',
    filmLead: 'Doce looks originales de película: cálidos, fríos, retrato y blanco y negro. Pruébalos en el editor. El pack cuesta 9 €, pago único, y va incluido con Creator.',
    filmCta: 'Abrir el Pack Film en el editor',
    filmLooks: FILM_PACK_LOOKS.map((look) => ({
      id: look.id,
      name: look.nameEs,
      preview: `/site/looks/film-pack/${look.id}-thumb.jpg`,
      editorUrl: `/es/editor?look=${look.id}`,
    })),
    compareLabel: 'Arrastra para comparar la foto antes y después del look',
    tryLabel: 'Probar en Lightframes',
    downloadXmp: 'Descargar .xmp',
    downloadCube: 'Descargar .cube',
    looks: FREE_PACK_LOOKS.map((look) => ({
      id: look.id,
      name: look.nameEs,
      description: look.descriptionEs,
      ...lookFiles(look.id),
      editorUrl: `/es/editor?look=${look.id}`,
    })),
    howTitle: 'Cómo usar los archivos',
    how: [
      {
        name: 'En Lightframes (sin subir nada)',
        text: 'Pulsa «Probar en Lightframes» en un look, abre tu foto y el preset se aplica en tu dispositivo. También puedes importar el .xmp o .cube desde Presets → Importar.',
      },
      {
        name: 'En Lightroom o Camera Raw (compatibilidad)',
        text: 'Importa el preset .xmp en Lightroom Classic, Lightroom o Camera Raw como alternativa. Estos archivos no incluyen perfiles de cámara ni ajustes locales.',
      },
      {
        name: 'En otras apps con LUT',
        text: 'Carga el .cube en cualquier editor que lea LUT 3D. Tamaño 33×33×33.',
      },
    ],
    faq: [
      {
        q: '¿Son presets copiados de Lightroom o de Etsy?',
        a: 'No. Cada look está definido en el repositorio de Lightframes y se genera por programa. Los LUT .cube se construyen a partir de transformaciones de color documentadas; los .xmp usan los mismos valores.',
      },
      {
        q: '¿Necesito Lightroom?',
        a: 'No. Lightframes aplica los looks en el navegador sin subir nada. Los .xmp son solo por compatibilidad si también usas apps de Adobe.',
      },
      {
        q: '¿Se suben mis fotos?',
        a: 'No. Las descargas son archivos estáticos de lightframes.si. La edición es local en tu navegador.',
      },
      {
        q: '¿Puedo usarlos comercialmente?',
        a: `Sí. Están bajo ${FREE_PACK_LICENSE}.`,
      },
    ],
    relatedTitle: 'Relacionado',
    related: [
      { label: 'Presets de fotos', path: '/es/herramientas/presets-fotos' },
      { label: 'Presets XMP sin Lightroom', path: '/es/presets-xmp-sin-lightroom' },
      { label: 'Aplicar LUT .cube', path: '/es/herramientas/aplicar-lut-foto' },
      { label: 'Look tipo Kodak Portra con presets gratis', path: '/es/blog/look-kodak-portra-presets-gratis' },
    ],
  },
} satisfies Record<Lang, unknown>

export type FreePresetsPackContent = (typeof freePresetsPack)['en']
