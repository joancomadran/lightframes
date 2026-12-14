import { bumpAiVersion, runModel } from './ai'
import { sourceKeyOf } from './cutout'
import { sourceDimensions, sourceResized, type RenderSource } from './imageProcessing'

/*
 * Depth for the lens blur. The depth model runs once per photo; its result is
 * a nearness map over the whole source (stretched to a square, like the
 * cutout), kept here and mapped through orientation and crop at render time.
 */

/** Side of the stored square nearness map. */
export const DEPTH_SIZE = 512
/** Long side of the photo as sent to the depth worker (Depth Anything's own input size). */
const MODEL_EDGE = 518

/** Nearness over the source (0–1 in both axes), DEPTH_SIZE² bytes, 255 = nearest. */
export type DepthMap = Uint8ClampedArray

const byKey = new Map<string, DepthMap>()
const byObject = new WeakMap<object, DepthMap>()
const MAX_KEYED = 12
const inFlight = new Map<object | string, Promise<void>>()

export function getDepth(source: RenderSource): DepthMap | null {
  const key = sourceKeyOf(source)
  return (key ? byKey.get(key) : byObject.get(source)) ?? null
}

function storeDepth(source: RenderSource, depth: DepthMap) {
  const key = sourceKeyOf(source)
  if (!key) {
    byObject.set(source, depth)
    return
  }
  byKey.delete(key)
  byKey.set(key, depth)
  while (byKey.size > MAX_KEYED) byKey.delete(byKey.keys().next().value!)
}

/** Bilinear resample of a `sw`×`sh` byte plane to the n×n square map. */
export function toSquare(src: Uint8ClampedArray, sw: number, sh: number, n = DEPTH_SIZE): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * n)
  for (let y = 0; y < n; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / n - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < n; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / n - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      const top = src[y0 * sw + x0]! + (src[y0 * sw + x1]! - src[y0 * sw + x0]!) * tx
      const bottom = src[y1 * sw + x0]! + (src[y1 * sw + x1]! - src[y1 * sw + x0]!) * tx
      out[y * n + x] = top + (bottom - top) * ty
    }
  }
  return out
}

/** Estimate the depth of `source` unless it is already known. */
export function ensureDepth(source: RenderSource): Promise<void> {
  if (getDepth(source)) return Promise.resolve()
  const id = sourceKeyOf(source) ?? source
  let job = inFlight.get(id)
  if (!job) {
    job = (async () => {
      const { width, height } = sourceDimensions(source)
      const scale = MODEL_EDGE / Math.max(width, height, 1)
      const w = Math.max(1, Math.round(width * scale))
      const h = Math.max(1, Math.round(height * scale))
      const rgba = sourceResized(source, w, h)
      if (!rgba) throw new Error('Could not read the photo')
      const nearness = await runModel({ kind: 'depth', rgba, width: w, height: h })
      storeDepth(source, toSquare(nearness, w, h))
      bumpAiVersion()
    })().finally(() => inFlight.delete(id))
    inFlight.set(id, job)
  }
  return job
}
