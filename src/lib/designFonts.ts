/**
 * Fonts for the Text studio. Every file is bundled with the app and served from our own
 * domain: no request ever goes to Google Fonts, so visitors' IP addresses are not shared
 * and nothing sets a cookie. All families are under the SIL Open Font License.
 *
 * Faces are registered lazily and only fetched when text uses them; the latin-ext files
 * load only for characters outside basic Latin (ā, ł, ő…).
 */
import InterLatinNormal from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import InterLatinExtNormal from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url'
import InterLatinItalic from '@fontsource-variable/inter/files/inter-latin-wght-italic.woff2?url'
import InterLatinExtItalic from '@fontsource-variable/inter/files/inter-latin-ext-wght-italic.woff2?url'
import MontserratLatinNormal from '@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url'
import MontserratLatinExtNormal from '@fontsource-variable/montserrat/files/montserrat-latin-ext-wght-normal.woff2?url'
import MontserratLatinItalic from '@fontsource-variable/montserrat/files/montserrat-latin-wght-italic.woff2?url'
import MontserratLatinExtItalic from '@fontsource-variable/montserrat/files/montserrat-latin-ext-wght-italic.woff2?url'
import PoppinsLatin400Normal from '@fontsource/poppins/files/poppins-latin-400-normal.woff2?url'
import PoppinsLatinExt400Normal from '@fontsource/poppins/files/poppins-latin-ext-400-normal.woff2?url'
import PoppinsLatin400Italic from '@fontsource/poppins/files/poppins-latin-400-italic.woff2?url'
import PoppinsLatinExt400Italic from '@fontsource/poppins/files/poppins-latin-ext-400-italic.woff2?url'
import PoppinsLatin700Normal from '@fontsource/poppins/files/poppins-latin-700-normal.woff2?url'
import PoppinsLatinExt700Normal from '@fontsource/poppins/files/poppins-latin-ext-700-normal.woff2?url'
import PoppinsLatin700Italic from '@fontsource/poppins/files/poppins-latin-700-italic.woff2?url'
import PoppinsLatinExt700Italic from '@fontsource/poppins/files/poppins-latin-ext-700-italic.woff2?url'
import PoppinsLatin800Normal from '@fontsource/poppins/files/poppins-latin-800-normal.woff2?url'
import PoppinsLatinExt800Normal from '@fontsource/poppins/files/poppins-latin-ext-800-normal.woff2?url'
import PoppinsLatin800Italic from '@fontsource/poppins/files/poppins-latin-800-italic.woff2?url'
import PoppinsLatinExt800Italic from '@fontsource/poppins/files/poppins-latin-ext-800-italic.woff2?url'
import FigtreeLatinNormal from '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?url'
import FigtreeLatinExtNormal from '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2?url'
import FigtreeLatinItalic from '@fontsource-variable/figtree/files/figtree-latin-wght-italic.woff2?url'
import FigtreeLatinExtItalic from '@fontsource-variable/figtree/files/figtree-latin-ext-wght-italic.woff2?url'
import BricolageGrotesqueLatinNormal from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url'
import BricolageGrotesqueLatinExtNormal from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-ext-wght-normal.woff2?url'
import OswaldLatinNormal from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2?url'
import OswaldLatinExtNormal from '@fontsource-variable/oswald/files/oswald-latin-ext-wght-normal.woff2?url'
import BebasNeueLatin400Normal from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url'
import BebasNeueLatinExt400Normal from '@fontsource/bebas-neue/files/bebas-neue-latin-ext-400-normal.woff2?url'
import AntonLatin400Normal from '@fontsource/anton/files/anton-latin-400-normal.woff2?url'
import AntonLatinExt400Normal from '@fontsource/anton/files/anton-latin-ext-400-normal.woff2?url'
import AbrilFatfaceLatin400Normal from '@fontsource/abril-fatface/files/abril-fatface-latin-400-normal.woff2?url'
import AbrilFatfaceLatinExt400Normal from '@fontsource/abril-fatface/files/abril-fatface-latin-ext-400-normal.woff2?url'
import PlayfairDisplayLatinNormal from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2?url'
import PlayfairDisplayLatinExtNormal from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-normal.woff2?url'
import PlayfairDisplayLatinItalic from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2?url'
import PlayfairDisplayLatinExtItalic from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-italic.woff2?url'
import LoraLatinNormal from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?url'
import LoraLatinExtNormal from '@fontsource-variable/lora/files/lora-latin-ext-wght-normal.woff2?url'
import LoraLatinItalic from '@fontsource-variable/lora/files/lora-latin-wght-italic.woff2?url'
import LoraLatinExtItalic from '@fontsource-variable/lora/files/lora-latin-ext-wght-italic.woff2?url'
import DmSerifDisplayLatin400Normal from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2?url'
import DmSerifDisplayLatinExt400Normal from '@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff2?url'
import DmSerifDisplayLatin400Italic from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-italic.woff2?url'
import DmSerifDisplayLatinExt400Italic from '@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-italic.woff2?url'
import DancingScriptLatinNormal from '@fontsource-variable/dancing-script/files/dancing-script-latin-wght-normal.woff2?url'
import DancingScriptLatinExtNormal from '@fontsource-variable/dancing-script/files/dancing-script-latin-ext-wght-normal.woff2?url'
import PacificoLatin400Normal from '@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?url'
import PacificoLatinExt400Normal from '@fontsource/pacifico/files/pacifico-latin-ext-400-normal.woff2?url'
import CaveatLatinNormal from '@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2?url'
import CaveatLatinExtNormal from '@fontsource-variable/caveat/files/caveat-latin-ext-wght-normal.woff2?url'
import SpaceMonoLatin400Normal from '@fontsource/space-mono/files/space-mono-latin-400-normal.woff2?url'
import SpaceMonoLatinExt400Normal from '@fontsource/space-mono/files/space-mono-latin-ext-400-normal.woff2?url'
import SpaceMonoLatin400Italic from '@fontsource/space-mono/files/space-mono-latin-400-italic.woff2?url'
import SpaceMonoLatinExt400Italic from '@fontsource/space-mono/files/space-mono-latin-ext-400-italic.woff2?url'
import SpaceMonoLatin700Normal from '@fontsource/space-mono/files/space-mono-latin-700-normal.woff2?url'
import SpaceMonoLatinExt700Normal from '@fontsource/space-mono/files/space-mono-latin-ext-700-normal.woff2?url'
import SpaceMonoLatin700Italic from '@fontsource/space-mono/files/space-mono-latin-700-italic.woff2?url'
import SpaceMonoLatinExt700Italic from '@fontsource/space-mono/files/space-mono-latin-ext-700-italic.woff2?url'

export type FontCategory = 'sans' | 'serif' | 'display' | 'script' | 'mono'

type FontFaceFile = { url: string; subset: 'latin' | 'latin-ext'; style: 'normal' | 'italic'; weight: string }

export type DesignFont = {
  family: string
  category: FontCategory
  /** Weights offered in the picker. */
  weights: number[]
  italic: boolean
  faces: FontFaceFile[]
}

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'

export const DESIGN_FONTS: DesignFont[] = [
  {
    family: 'Inter',
    category: 'sans',
    weights: [300, 400, 600, 800],
    italic: true,
    faces: [
      { url: InterLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: InterLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
      { url: InterLatinItalic, subset: 'latin', style: 'italic', weight: '100 900' },
      { url: InterLatinExtItalic, subset: 'latin-ext', style: 'italic', weight: '100 900' },
    ],
  },
  {
    family: 'Montserrat',
    category: 'sans',
    weights: [400, 600, 800],
    italic: true,
    faces: [
      { url: MontserratLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: MontserratLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
      { url: MontserratLatinItalic, subset: 'latin', style: 'italic', weight: '100 900' },
      { url: MontserratLatinExtItalic, subset: 'latin-ext', style: 'italic', weight: '100 900' },
    ],
  },
  {
    family: 'Poppins',
    category: 'sans',
    weights: [400, 700, 800],
    italic: true,
    faces: [
      { url: PoppinsLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: PoppinsLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
      { url: PoppinsLatin400Italic, subset: 'latin', style: 'italic', weight: '400' },
      { url: PoppinsLatinExt400Italic, subset: 'latin-ext', style: 'italic', weight: '400' },
      { url: PoppinsLatin700Normal, subset: 'latin', style: 'normal', weight: '700' },
      { url: PoppinsLatinExt700Normal, subset: 'latin-ext', style: 'normal', weight: '700' },
      { url: PoppinsLatin700Italic, subset: 'latin', style: 'italic', weight: '700' },
      { url: PoppinsLatinExt700Italic, subset: 'latin-ext', style: 'italic', weight: '700' },
      { url: PoppinsLatin800Normal, subset: 'latin', style: 'normal', weight: '800' },
      { url: PoppinsLatinExt800Normal, subset: 'latin-ext', style: 'normal', weight: '800' },
      { url: PoppinsLatin800Italic, subset: 'latin', style: 'italic', weight: '800' },
      { url: PoppinsLatinExt800Italic, subset: 'latin-ext', style: 'italic', weight: '800' },
    ],
  },
  {
    family: 'Figtree',
    category: 'sans',
    weights: [400, 600, 800],
    italic: true,
    faces: [
      { url: FigtreeLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: FigtreeLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
      { url: FigtreeLatinItalic, subset: 'latin', style: 'italic', weight: '100 900' },
      { url: FigtreeLatinExtItalic, subset: 'latin-ext', style: 'italic', weight: '100 900' },
    ],
  },
  {
    family: 'Bricolage Grotesque',
    category: 'display',
    weights: [400, 600, 800],
    italic: false,
    faces: [
      { url: BricolageGrotesqueLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: BricolageGrotesqueLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
    ],
  },
  {
    family: 'Oswald',
    category: 'display',
    weights: [400, 600, 700],
    italic: false,
    faces: [
      { url: OswaldLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: OswaldLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
    ],
  },
  {
    family: 'Bebas Neue',
    category: 'display',
    weights: [400],
    italic: false,
    faces: [
      { url: BebasNeueLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: BebasNeueLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
    ],
  },
  {
    family: 'Anton',
    category: 'display',
    weights: [400],
    italic: false,
    faces: [
      { url: AntonLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: AntonLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
    ],
  },
  {
    family: 'Abril Fatface',
    category: 'serif',
    weights: [400],
    italic: false,
    faces: [
      { url: AbrilFatfaceLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: AbrilFatfaceLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
    ],
  },
  {
    family: 'Playfair Display',
    category: 'serif',
    weights: [400, 600, 800],
    italic: true,
    faces: [
      { url: PlayfairDisplayLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: PlayfairDisplayLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
      { url: PlayfairDisplayLatinItalic, subset: 'latin', style: 'italic', weight: '100 900' },
      { url: PlayfairDisplayLatinExtItalic, subset: 'latin-ext', style: 'italic', weight: '100 900' },
    ],
  },
  {
    family: 'Lora',
    category: 'serif',
    weights: [400, 600, 700],
    italic: true,
    faces: [
      { url: LoraLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: LoraLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
      { url: LoraLatinItalic, subset: 'latin', style: 'italic', weight: '100 900' },
      { url: LoraLatinExtItalic, subset: 'latin-ext', style: 'italic', weight: '100 900' },
    ],
  },
  {
    family: 'DM Serif Display',
    category: 'serif',
    weights: [400],
    italic: true,
    faces: [
      { url: DmSerifDisplayLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: DmSerifDisplayLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
      { url: DmSerifDisplayLatin400Italic, subset: 'latin', style: 'italic', weight: '400' },
      { url: DmSerifDisplayLatinExt400Italic, subset: 'latin-ext', style: 'italic', weight: '400' },
    ],
  },
  {
    family: 'Dancing Script',
    category: 'script',
    weights: [400, 700],
    italic: false,
    faces: [
      { url: DancingScriptLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: DancingScriptLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
    ],
  },
  {
    family: 'Pacifico',
    category: 'script',
    weights: [400],
    italic: false,
    faces: [
      { url: PacificoLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: PacificoLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
    ],
  },
  {
    family: 'Caveat',
    category: 'script',
    weights: [400, 700],
    italic: false,
    faces: [
      { url: CaveatLatinNormal, subset: 'latin', style: 'normal', weight: '100 900' },
      { url: CaveatLatinExtNormal, subset: 'latin-ext', style: 'normal', weight: '100 900' },
    ],
  },
  {
    family: 'Space Mono',
    category: 'mono',
    weights: [400, 700],
    italic: true,
    faces: [
      { url: SpaceMonoLatin400Normal, subset: 'latin', style: 'normal', weight: '400' },
      { url: SpaceMonoLatinExt400Normal, subset: 'latin-ext', style: 'normal', weight: '400' },
      { url: SpaceMonoLatin400Italic, subset: 'latin', style: 'italic', weight: '400' },
      { url: SpaceMonoLatinExt400Italic, subset: 'latin-ext', style: 'italic', weight: '400' },
      { url: SpaceMonoLatin700Normal, subset: 'latin', style: 'normal', weight: '700' },
      { url: SpaceMonoLatinExt700Normal, subset: 'latin-ext', style: 'normal', weight: '700' },
      { url: SpaceMonoLatin700Italic, subset: 'latin', style: 'italic', weight: '700' },
      { url: SpaceMonoLatinExt700Italic, subset: 'latin-ext', style: 'italic', weight: '700' },
    ],
  },
]

/** Fonts someone added from their own files this session. */
const customFonts: DesignFont[] = []

export function allFonts(): DesignFont[] {
  return [...customFonts, ...DESIGN_FONTS]
}

export function fontByFamily(family: string): DesignFont | undefined {
  return allFonts().find((font) => font.family === family)
}


const registered = new Set<string>()

/** Adds the @font-face rules for a family; the browser fetches a file only when text needs it. */
export function registerFont(family: string): void {
  if (registered.has(family) || typeof document === 'undefined' || !('fonts' in document)) return
  const font = DESIGN_FONTS.find((f) => f.family === family)
  if (!font) return
  registered.add(family)
  for (const face of font.faces) {
    const ff = new FontFace(family, `url(${face.url}) format('woff2')`, {
      style: face.style,
      weight: face.weight,
      unicodeRange: face.subset === 'latin' ? LATIN : LATIN_EXT,
      display: 'swap',
    })
    document.fonts.add(ff)
  }
}

/**
 * Resolves once the faces a piece of text needs are loaded, so the canvas draws the real
 * font and not a fallback. Never rejects: a font that fails leaves the fallback in place.
 */
export async function ensureFont(family: string, weight: number, italic: boolean, text = 'Aa'): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  registerFont(family)
  try {
    await document.fonts.load(`${italic ? 'italic ' : ''}${Math.round(weight)} 32px "${family}"`, text || 'Aa')
  } catch {
    // Keep the fallback.
  }
}

/** Nearest weight the font actually offers. */
export function nearestWeight(font: DesignFont | undefined, weight: number): number {
  if (!font || font.weights.length === 0) return weight
  if (font.faces.some((face) => face.weight.includes(' '))) return weight
  return font.weights.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), font.weights[0]!)
}

const FONT_EXT = /\.(ttf|otf|woff2?)$/i

/**
 * Loads a font file from the device for this session. It is read locally and never uploaded.
 * Returns the family name to use, or null when the file is not a font the browser can read.
 */
export async function addCustomFont(file: File): Promise<string | null> {
  if (!FONT_EXT.test(file.name) || typeof document === 'undefined' || !('fonts' in document)) return null
  const base = file.name.replace(FONT_EXT, '').replace(/[-_]+/g, ' ').trim() || 'Custom font'
  let family = base
  for (let n = 2; allFonts().some((f) => f.family === family); n++) family = `${base} ${n}`
  try {
    const face = new FontFace(family, await file.arrayBuffer())
    await face.load()
    document.fonts.add(face)
  } catch {
    return null
  }
  customFonts.unshift({ family, category: 'sans', weights: [400], italic: false, faces: [] })
  registered.add(family)
  return family
}

export function isCustomFont(family: string): boolean {
  return customFonts.some((f) => f.family === family)
}
