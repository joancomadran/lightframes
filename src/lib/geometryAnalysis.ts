import { DEFAULT_EDITS, type EditParams, type UprightMode } from '../types/edits'
import { prepareBase, type RenderSource } from './imageProcessing'
import { CA_MAX } from './lensGeometry'
import { detectLines, estimateChromaticAberration, solveUpright, type Angles, type ChannelImage } from './upright'

/** Long edge of the copy the analysis looks at: enough for lines and fringes, fast on a phone. */
const ANALYSIS_EDGE = 1200

function toSrgb(v: number): number {
  if (v <= 0) return 0
  if (v >= 1) return 1
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
}

/** The photo oriented and with `lens` applied, as gamma channels (no colour edits, no crop). */
function channels(source: RenderSource, edits: EditParams, lens: EditParams['lens']): ChannelImage | null {
  const base = prepareBase(
    source,
    { ...DEFAULT_EDITS, rotate: edits.rotate, heal: edits.heal, liquify: edits.liquify, lens },
    ANALYSIS_EDGE,
  )
  if (!base) return null
  const n = base.width * base.height
  const img: ChannelImage = {
    width: base.width,
    height: base.height,
    r: new Float32Array(n),
    g: new Float32Array(n),
    b: new Float32Array(n),
    alpha: new Uint8Array(n),
  }
  for (let i = 0; i < n; i++) img.alpha[i] = base.data[i * 4 + 3]!
  if (base.linear) {
    const { data, scale } = base.linear
    for (let i = 0; i < n; i++) {
      img.r[i] = toSrgb(data[i * 3]! * scale)
      img.g[i] = toSrgb(data[i * 3 + 1]! * scale)
      img.b[i] = toSrgb(data[i * 3 + 2]! * scale)
    }
  } else {
    for (let i = 0; i < n; i++) {
      img.r[i] = base.data[i * 4]! / 255
      img.g[i] = base.data[i * 4 + 1]! / 255
      img.b[i] = base.data[i * 4 + 2]! / 255
    }
  }
  return img
}

/** Upright angles for this photo (after its lens corrections), or null when it has too few straight lines. */
export function analyzeUpright(
  source: RenderSource,
  edits: EditParams,
  mode: Exclude<UprightMode, 'off'>,
): Angles | null {
  const img = channels(source, edits, edits.lens)
  if (!img) return null
  return solveUpright(detectLines(img), mode)
}

/** Chromatic aberration sliders that cancel the fringes measured in this photo. */
export function analyzeChromaticAberration(
  source: RenderSource,
  edits: EditParams,
): { caRed: number; caBlue: number } | null {
  const lens = edits.lens ? { ...edits.lens, caRed: 0, caBlue: 0, vignetting: 0 } : undefined
  const img = channels(source, edits, lens)
  if (!img) return null
  const found = estimateChromaticAberration(img)
  if (!found) return null
  const slider = (scale: number) => Math.round(Math.min(100, Math.max(-100, (scale / CA_MAX) * 100)))
  return { caRed: slider(found.red), caBlue: slider(found.blue) }
}
