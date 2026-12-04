import {
  isNeutralLens,
  isNeutralTransform,
  type LensCorrection,
  type PerspectiveTransform,
} from '../types/edits'

/*
 * Lens corrections and perspective, as one warp of the oriented photo (after
 * the 90° steps, before straighten and crop). The output keeps the oriented
 * size, so crop, masks and overlays keep their coordinates.
 *
 * Points are normalized by the long edge around the centre. A pinhole camera
 * with a focal length of one long edge turns them into rays: perspective is a
 * rotation of those rays (roll, then pitch, then yaw), lens distortion a
 * radial scale before it.
 */

/** Distortion at ±100: the corner samples this much nearer to / farther from the centre. */
const DISTORTION_MAX = 0.3
/** Chromatic aberration at ±100: red or blue scaled by this fraction around the centre. */
export const CA_MAX = 0.002
/** Lens vignetting at ±100: stops of gain at the corners. */
const VIGNETTE_STOPS = 1.2
/** Vertical / horizontal at ±100, in degrees of camera tilt. */
const KEYSTONE_DEGREES = 30
const DEG = Math.PI / 180

export type Warp = {
  /** Oriented image size the warp was built for, in pixels. */
  w: number
  h: number
  /** Red and blue sample at centre + (green − centre) × these. */
  caRed: number
  caBlue: number
  /** Stops of gain at the corners (lens space); 0 for none. */
  vignetteStops: number
  /** True when pixels move (not only vignetting). */
  moves: boolean
  /**
   * Output pixel → where to sample the input (green), written to `out`.
   * Returns false when the point has no source (behind the camera).
   */
  toSource(x: number, y: number, out: Float64Array): boolean
  /** Input pixel → where it lands in the output; false when it falls outside the view. */
  fromSource(x: number, y: number, out: Float64Array): boolean
  /** Gain for a source pixel (lens vignetting). */
  gainAt(x: number, y: number): number
}

type Mat3 = [number, number, number, number, number, number, number, number, number]

function mul(a: Mat3, b: Mat3): Mat3 {
  const out = new Array(9) as Mat3
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!
    }
  }
  return out
}

function rotX(rad: number): Mat3 {
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return [1, 0, 0, 0, c, -s, 0, s, c]
}

function rotY(rad: number): Mat3 {
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return [c, 0, s, 0, 1, 0, -s, 0, c]
}

function rotZ(rad: number): Mat3 {
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return [c, -s, 0, s, c, 0, 0, 0, 1]
}

/** Ray rotation for these angles (degrees): roll first, then pitch, then yaw. */
export function perspectiveRotation(pitch: number, yaw: number, roll: number): Mat3 {
  return mul(rotY(yaw * DEG), mul(rotX(pitch * DEG), rotZ(roll * DEG)))
}

/** Total camera angles (degrees) of a transform: Upright's plus the sliders'. */
export function transformAngles(t: PerspectiveTransform): { pitch: number; yaw: number; roll: number } {
  const up = t.upright === 'off' ? { pitch: 0, yaw: 0, roll: 0 } : t.uprightAngles
  return {
    // Negative vertical widens the top (a building shot from below stops leaning back).
    pitch: up.pitch - (t.vertical / 100) * KEYSTONE_DEGREES,
    yaw: up.yaw + (t.horizontal / 100) * KEYSTONE_DEGREES,
    roll: up.roll + t.rotate,
  }
}

type Params = {
  w: number
  h: number
  L: number
  /** Half-diagonal, normalized. */
  rd2: number
  k: number
  R: Mat3
  /** Where the centre lands after rotation; subtracted so the photo stays centred. */
  cx: number
  cy: number
  ax: number
  ay: number
  ox: number
  oy: number
}

/** Output (normalized, before zoom) → lens space (normalized). */
function inverse(p: Params, zoom: number, u: number, v: number, out: Float64Array): boolean {
  const qx = (u - p.ox) / zoom / p.ax + p.cx
  const qy = (v - p.oy) / zoom / p.ay + p.cy
  const R = p.R
  // Rᵀ · (qx, qy, 1)
  const rx = R[0] * qx + R[3] * qy + R[6]
  const ry = R[1] * qx + R[4] * qy + R[7]
  const rz = R[2] * qx + R[5] * qy + R[8]
  if (rz <= 1e-6) return false
  let x = rx / rz
  let y = ry / rz
  if (p.k !== 0) {
    const m = 1 + (p.k * (x * x + y * y)) / p.rd2
    x *= m
    y *= m
  }
  out[0] = x
  out[1] = y
  return true
}

/** Lens space (normalized) → output (normalized). */
function forward(p: Params, zoom: number, x: number, y: number, out: Float64Array): boolean {
  let px = x
  let py = y
  if (p.k !== 0) {
    // Solve ρ(1 + kρ²/rd²) = |P| for ρ (Newton; the map is monotonic over the frame).
    const target = Math.hypot(x, y)
    if (target > 1e-9) {
      let rho = target
      for (let i = 0; i < 8; i++) {
        const f = rho * (1 + (p.k * rho * rho) / p.rd2) - target
        const df = 1 + (3 * p.k * rho * rho) / p.rd2
        if (Math.abs(df) < 1e-6) break
        rho -= f / df
      }
      const s = rho / target
      px = x * s
      py = y * s
    }
  }
  const R = p.R
  const rx = R[0] * px + R[1] * py + R[2]
  const ry = R[3] * px + R[4] * py + R[5]
  const rz = R[6] * px + R[7] * py + R[8]
  if (rz <= 1e-6) return false
  out[0] = ((rx / rz - p.cx) * p.ax) * zoom + p.ox
  out[1] = ((ry / rz - p.cy) * p.ay) * zoom + p.oy
  return true
}

const EDGE_SAMPLES = 24

/** Smallest zoom (≥ 1) at which every edge of the output still has a source pixel under it. */
function coverZoom(p: Params): number {
  const hw = p.w / 2 / p.L
  const hh = p.h / 2 / p.L
  const eps = 0.5 / p.L
  const pt = new Float64Array(2)
  const covers = (zoom: number) => {
    for (let i = 0; i <= EDGE_SAMPLES; i++) {
      const t = (i / EDGE_SAMPLES) * 2 - 1
      const edges: [number, number][] = [
        [t * hw, -hh],
        [t * hw, hh],
        [-hw, t * hh],
        [hw, t * hh],
      ]
      for (const [u, v] of edges) {
        if (!inverse(p, zoom, u, v, pt)) return false
        if (Math.abs(pt[0]!) > hw + eps || Math.abs(pt[1]!) > hh + eps) return false
      }
    }
    return true
  }
  if (covers(1)) return 1
  let lo = 1
  let hi = 8
  if (!covers(hi)) return hi
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (covers(mid)) hi = mid
    else lo = mid
  }
  return hi
}

const cache = new Map<string, Warp | null>()

/**
 * The warp for an oriented image of `w`×`h`, or null when the lens and
 * transform change nothing.
 */
export function prepareWarp(
  lens: LensCorrection | undefined,
  transform: PerspectiveTransform | undefined,
  w: number,
  h: number,
): Warp | null {
  const lensOn = !isNeutralLens(lens)
  const transformOn = !isNeutralTransform(transform)
  if ((!lensOn && !transformOn) || w <= 0 || h <= 0) return null
  const key = `${w}x${h}|${lensOn ? JSON.stringify(lens) : ''}|${transformOn ? JSON.stringify(transform) : ''}`
  if (cache.has(key)) return cache.get(key)!
  const warp = buildWarp(lensOn ? lens! : null, transformOn ? transform! : null, w, h)
  if (cache.size > 32) cache.clear()
  cache.set(key, warp)
  return warp
}

function buildWarp(lens: LensCorrection | null, t: PerspectiveTransform | null, w: number, h: number): Warp {
  const L = Math.max(w, h)
  const halfDiag = Math.hypot(w, h) / 2 / L
  const angles = t ? transformAngles(t) : { pitch: 0, yaw: 0, roll: 0 }
  const R = perspectiveRotation(angles.pitch, angles.yaw, angles.roll)
  // Where the centre ray lands: subtract it so the photo stays centred.
  const cz = R[8]
  const aspect = (t?.aspect ?? 0) / 100
  const p: Params = {
    w,
    h,
    L,
    rd2: halfDiag * halfDiag,
    k: -((lens?.distortion ?? 0) / 100) * DISTORTION_MAX,
    R,
    cx: cz > 1e-6 ? R[2] / cz : 0,
    cy: cz > 1e-6 ? R[5] / cz : 0,
    ax: 2 ** (aspect * 0.25),
    ay: 2 ** (-aspect * 0.25),
    ox: (((t?.offsetX ?? 0) / 100) * w) / 2 / L,
    oy: (((t?.offsetY ?? 0) / 100) * h) / 2 / L,
  }
  const moves = p.k !== 0 || Boolean(t)
  const zoom = ((t?.scale ?? 100) / 100) * (t?.constrain !== false && moves ? coverZoom(p) : 1)
  const vignetteStops = ((lens?.vignetting ?? 0) / 100) * VIGNETTE_STOPS
  const hw = w / 2
  const hh = h / 2

  return {
    w,
    h,
    caRed: 1 + ((lens?.caRed ?? 0) / 100) * CA_MAX,
    caBlue: 1 + ((lens?.caBlue ?? 0) / 100) * CA_MAX,
    vignetteStops,
    moves,
    toSource(x, y, out) {
      if (!moves) {
        out[0] = x
        out[1] = y
        return true
      }
      if (!inverse(p, zoom, (x - hw) / L, (y - hh) / L, out)) return false
      out[0] = out[0]! * L + hw
      out[1] = out[1]! * L + hh
      return true
    },
    fromSource(x, y, out) {
      if (!moves) {
        out[0] = x
        out[1] = y
        return true
      }
      if (!forward(p, zoom, (x - hw) / L, (y - hh) / L, out)) return false
      out[0] = out[0]! * L + hw
      out[1] = out[1]! * L + hh
      return true
    },
    gainAt(x, y) {
      if (vignetteStops === 0) return 1
      const u = (x - hw) / L
      const v = (y - hh) / L
      return 2 ** ((vignetteStops * (u * u + v * v)) / p.rd2)
    },
  }
}

const DECODE = (() => {
  const lut = new Float32Array(256)
  for (let i = 0; i < 256; i++) {
    const v = i / 255
    lut[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return lut
})()

function encode8(v: number): number {
  if (v <= 0) return 0
  if (v >= 1) return 255
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
  return s * 255 + 0.5
}

/** Bilinear sample of one channel at a continuous pixel position (pixel centres at +0.5). */
function sample8(data: Uint8ClampedArray, w: number, h: number, x: number, y: number, ch: number): number {
  const fx = Math.min(w - 1, Math.max(0, x - 0.5))
  const fy = Math.min(h - 1, Math.max(0, y - 0.5))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(w - 1, x0 + 1)
  const y1 = Math.min(h - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0
  const a = data[(y0 * w + x0) * 4 + ch]!
  const b = data[(y0 * w + x1) * 4 + ch]!
  const c = data[(y1 * w + x0) * 4 + ch]!
  const d = data[(y1 * w + x1) * 4 + ch]!
  const top = a + (b - a) * tx
  return top + (c + (d - c) * tx - top) * ty
}

/** 8-bit RGBA through the warp (same size); pixels with no source come out transparent. */
export function warpRgba(src: Uint8ClampedArray, w: number, h: number, warp: Warp): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(w * h * 4)
  const pt = new Float64Array(2)
  const cxp = w / 2
  const cyp = h / 2
  const ca = warp.caRed !== 1 || warp.caBlue !== 1
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      if (!warp.toSource(x + 0.5, y + 0.5, pt)) continue
      const gx = pt[0]!
      const gy = pt[1]!
      if (gx < 0 || gy < 0 || gx > w || gy > h) continue
      let r: number
      let b: number
      const g = sample8(src, w, h, gx, gy, 1)
      if (ca) {
        r = sample8(src, w, h, cxp + (gx - cxp) * warp.caRed, cyp + (gy - cyp) * warp.caRed, 0)
        b = sample8(src, w, h, cxp + (gx - cxp) * warp.caBlue, cyp + (gy - cyp) * warp.caBlue, 2)
      } else {
        r = sample8(src, w, h, gx, gy, 0)
        b = sample8(src, w, h, gx, gy, 2)
      }
      if (warp.vignetteStops !== 0) {
        const gain = warp.gainAt(gx, gy)
        out[i] = encode8(DECODE[Math.round(r)]! * gain)
        out[i + 1] = encode8(DECODE[Math.round(g)]! * gain)
        out[i + 2] = encode8(DECODE[Math.round(b)]! * gain)
      } else {
        out[i] = r
        out[i + 1] = g
        out[i + 2] = b
      }
      out[i + 3] = sample8(src, w, h, gx, gy, 3)
    }
  }
  return out
}
