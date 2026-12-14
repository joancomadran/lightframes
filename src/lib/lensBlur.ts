import type { LensBlur } from '../types/edits'
import { boxBlurFast } from './imageProcessing'

/*
 * Lens blur: each pixel blurs by how far its depth is from the focus depth
 * (its "circle of confusion"). A few blur levels are computed on a small grid
 * and every pixel blends between the two around its own radius.
 *
 * Each level is a normalized convolution weighted by how blurred the source
 * pixels are themselves, so a sharp subject does not smear a halo into the
 * blurred background behind it.
 */

/** Blur radius at 100, as a fraction of the long edge (box radius, three passes). */
export const MAX_LENS_BLUR = 0.02
/** Blur levels are computed at most this big, then scaled up. */
const GRID_EDGE = 1024
/** Depth distance beyond the sharp range at which the blur reaches full strength. */
const FALLOFF = 0.35
/** Blurred levels between sharp and full blur. */
const LEVELS = 3
/** Sharp pixels still count a little, so a level is never empty. */
const MIN_WEIGHT = 0.03

type Pixels = { data: Uint8ClampedArray; width: number; height: number }

/** Blur radius per pixel as a fraction (0–1) of the strongest, from nearness and the focus. */
export function confusion(nearness: number, focus: number, range: number): number {
  const sharp = (range / 100) * 0.5
  const d = Math.abs(nearness - focus) - sharp
  if (d <= 0) return 0
  const t = Math.min(1, d / FALLOFF)
  // Ease in, so the edge of the sharp zone does not show as a line.
  return t * t * (3 - 2 * t)
}

export function applyLensBlur(image: Pixels, depth: Uint8Array, focusDepth: number, blur: LensBlur): void {
  const { data, width, height } = image
  const maxRadius = (blur.amount / 100) * MAX_LENS_BLUR * Math.max(width, height)
  if (maxRadius < 0.5) return
  const pixels = width * height
  const coc = new Float32Array(pixels)
  let any = false
  for (let k = 0; k < pixels; k++) {
    coc[k] = confusion(depth[k]! / 255, focusDepth, blur.range)
    if (coc[k]! > 0) any = true
  }
  if (!any) return

  const scale = Math.min(1, GRID_EDGE / Math.max(width, height))
  const gw = Math.max(1, Math.round(width * scale))
  const gh = Math.max(1, Math.round(height * scale))
  const plane = gw * gh
  // Area-average colour and confusion down to the grid.
  const r = new Float32Array(plane)
  const g = new Float32Array(plane)
  const b = new Float32Array(plane)
  const c = new Float32Array(plane)
  const n = new Float32Array(plane)
  for (let y = 0; y < height; y++) {
    const gy = Math.min(gh - 1, Math.floor(y * scale))
    for (let x = 0; x < width; x++) {
      const k = y * width + x
      const j = gy * gw + Math.min(gw - 1, Math.floor(x * scale))
      r[j] = r[j]! + data[k * 4]!
      g[j] = g[j]! + data[k * 4 + 1]!
      b[j] = b[j]! + data[k * 4 + 2]!
      c[j] = c[j]! + coc[k]!
      n[j] = n[j]! + 1
    }
  }
  for (let j = 0; j < plane; j++) {
    const count = n[j]! || 1
    r[j] = r[j]! / count
    g[j] = g[j]! / count
    b[j] = b[j]! / count
    c[j] = c[j]! / count
  }

  // levels[i] holds premultiplied r, g, b and the weight, blurred at radius (i + 1) / LEVELS.
  const levels: [Float32Array, Float32Array, Float32Array, Float32Array][] = []
  for (let level = 1; level <= LEVELS; level++) {
    const fraction = level / LEVELS
    const radius = Math.max(1, Math.round(maxRadius * fraction * scale))
    const wr = new Float32Array(plane)
    const wg = new Float32Array(plane)
    const wb = new Float32Array(plane)
    const ww = new Float32Array(plane)
    for (let j = 0; j < plane; j++) {
      const w = Math.max(MIN_WEIGHT, Math.min(1, c[j]! / fraction))
      wr[j] = r[j]! * w
      wg[j] = g[j]! * w
      wb[j] = b[j]! * w
      ww[j] = w
    }
    levels.push([
      boxBlurFast(wr, gw, gh, radius, 3),
      boxBlurFast(wg, gw, gh, radius, 3),
      boxBlurFast(wb, gw, gh, radius, 3),
      boxBlurFast(ww, gw, gh, radius, 3),
    ])
  }

  const out = [0, 0, 0]
  for (let y = 0; y < height; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) * scale - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(gh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < width; x++) {
      const k = y * width + x
      const t = coc[k]! * LEVELS
      if (t <= 0) continue
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) * scale - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(gw - 1, x0 + 1)
      const tx = fx - x0
      const sample = (p: Float32Array) => {
        const top = p[y0 * gw + x0]! + (p[y0 * gw + x1]! - p[y0 * gw + x0]!) * tx
        const bottom = p[y1 * gw + x0]! + (p[y1 * gw + x1]! - p[y1 * gw + x0]!) * tx
        return top + (bottom - top) * ty
      }
      const i = k * 4
      const levelColour = (level: number) => {
        if (level === 0) {
          out[0] = data[i]!
          out[1] = data[i + 1]!
          out[2] = data[i + 2]!
          return
        }
        const [pr, pg, pb, pw] = levels[level - 1]!
        const w = Math.max(1e-6, sample(pw))
        out[0] = sample(pr) / w
        out[1] = sample(pg) / w
        out[2] = sample(pb) / w
      }
      const lo = Math.min(LEVELS - 1, Math.floor(t))
      const mix = Math.min(1, t - lo)
      levelColour(lo)
      const ar = out[0]!
      const ag = out[1]!
      const ab = out[2]!
      levelColour(lo + 1)
      data[i] = ar + (out[0]! - ar) * mix
      data[i + 1] = ag + (out[1]! - ag) * mix
      data[i + 2] = ab + (out[2]! - ab) * mix
    }
  }
}
