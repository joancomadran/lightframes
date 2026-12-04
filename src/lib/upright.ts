import type { UprightMode } from '../types/edits'
import { perspectiveRotation } from './lensGeometry'

/*
 * Upright: find the straight lines in the photo, where the near-vertical and
 * near-horizontal ones meet (their vanishing points), and the camera rotation
 * that makes them parallel again. Points are normalized like lensGeometry
 * (centre origin, divided by the long edge, focal length 1), so the angles
 * found here drive that warp directly.
 */

/** A photo's channels, gamma-encoded 0–1, plus which pixels are image at all. */
export type ChannelImage = {
  width: number
  height: number
  r: Float32Array
  g: Float32Array
  b: Float32Array
  /** 0 where there is no image (empty edges after a lens correction). */
  alpha: Uint8Array
}

export type Angles = { pitch: number; yaw: number; roll: number }

type Line = {
  /** Unit normal and offset: a·x + b·y + c = 0 in normalized coordinates. */
  a: number
  b: number
  c: number
  /** Midpoint, normalized. */
  mx: number
  my: number
  /** Supporting edge pixels: the line's weight. */
  weight: number
  /** Direction angle in radians, 0…π (0 = horizontal). */
  angle: number
}

const DEG = Math.PI / 180

function luminance(img: ChannelImage): Float32Array {
  const n = img.width * img.height
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = 0.2126 * img.r[i]! + 0.7152 * img.g[i]! + 0.0722 * img.b[i]!
  return out
}

function sobel(gray: Float32Array, w: number, h: number) {
  const gx = new Float32Array(w * h)
  const gy = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const tl = gray[i - w - 1]!
      const t = gray[i - w]!
      const tr = gray[i - w + 1]!
      const l = gray[i - 1]!
      const r = gray[i + 1]!
      const bl = gray[i + w - 1]!
      const b = gray[i + w]!
      const br = gray[i + w + 1]!
      gx[i] = (tr + 2 * r + br - tl - 2 * l - bl) / 8
      gy[i] = (bl + 2 * b + br - tl - 2 * t - tr) / 8
    }
  }
  return { gx, gy }
}

/** Thin, strong edge pixels away from empty (transparent) areas. */
function edgePixels(img: ChannelImage, gx: Float32Array, gy: Float32Array) {
  const { width: w, height: h, alpha } = img
  const mag = new Float32Array(w * h)
  for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(gx[i]!, gy[i]!)
  const sorted = Float32Array.from(mag).sort()
  const threshold = Math.max(0.02, sorted[Math.floor(sorted.length * 0.88)]!)
  const xs: number[] = []
  const ys: number[] = []
  const thetas: number[] = []
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x
      const m = mag[i]!
      if (m < threshold) continue
      if (alpha[i - w - 1]! < 255 || alpha[i - w + 1]! < 255 || alpha[i + w - 1]! < 255 || alpha[i + w + 1]! < 255) {
        continue
      }
      // Non-maximum suppression along the gradient keeps edges one pixel wide.
      const ux = gx[i]! / m
      const uy = gy[i]! / m
      const step = Math.abs(ux) > Math.abs(uy) ? (ux > 0 ? 1 : -1) : (uy > 0 ? w : -w)
      if (mag[i + step]! > m || mag[i - step]! >= m) continue
      xs.push(x + 0.5)
      ys.push(y + 0.5)
      // Normal angle mod π.
      let theta = Math.atan2(uy, ux)
      if (theta < 0) theta += Math.PI
      if (theta >= Math.PI) theta -= Math.PI
      thetas.push(theta)
    }
  }
  return { xs, ys, thetas }
}

const THETA_BINS = 360
const RHO_STEP = 2
/** Largest break (px) inside one line segment. */
const MAX_GAP = 12
/** Only lines within this of vertical or horizontal take part. */
const AXIS_RANGE = 40 * DEG

function nearAxis(theta: number): boolean {
  // Normal near 0/π: a near-vertical line; near π/2: near-horizontal.
  const d = Math.min(theta, Math.PI - theta)
  return d < AXIS_RANGE || Math.abs(theta - Math.PI / 2) < AXIS_RANGE
}

function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % Math.PI
  return Math.min(d, Math.PI - d)
}

/** Straight lines in the photo, strongest first. */
export function detectLines(img: ChannelImage): Line[] {
  const { width: w, height: h } = img
  const L = Math.max(w, h)
  const { gx, gy } = sobel(luminance(img), w, h)
  const { xs, ys, thetas } = edgePixels(img, gx, gy)
  const cx = w / 2
  const cy = h / 2
  // ρ in 2 px bins: real edges wander a pixel either side of the line.
  const maxRho = Math.ceil(Math.hypot(w, h) / 2 / RHO_STEP)
  const rhoBins = maxRho * 2 + 1
  const acc = new Uint32Array(THETA_BINS * rhoBins)
  const cosT = new Float32Array(THETA_BINS)
  const sinT = new Float32Array(THETA_BINS)
  for (let t = 0; t < THETA_BINS; t++) {
    cosT[t] = Math.cos((t * Math.PI) / THETA_BINS)
    sinT[t] = Math.sin((t * Math.PI) / THETA_BINS)
  }

  // Each edge pixel votes only near its own gradient direction.
  for (let k = 0; k < xs.length; k++) {
    const theta = thetas[k]!
    if (!nearAxis(theta)) continue
    const x = xs[k]! - cx
    const y = ys[k]! - cy
    const t0 = Math.round((theta / Math.PI) * THETA_BINS)
    for (let dt = -5; dt <= 5; dt++) {
      const t = (t0 + dt + THETA_BINS) % THETA_BINS
      const rho = Math.round((x * cosT[t]! + y * sinT[t]!) / RHO_STEP) + maxRho
      acc[t * rhoBins + rho]!++
    }
  }

  const minVotes = Math.max(20, Math.round(L * 0.035))
  const peaks: { t: number; rho: number; votes: number }[] = []
  for (let t = 0; t < THETA_BINS; t++) {
    for (let r = 1; r < rhoBins - 1; r++) {
      const v = acc[t * rhoBins + r]!
      if (v < minVotes) continue
      if (v < acc[t * rhoBins + r - 1]! || v < acc[t * rhoBins + r + 1]!) continue
      peaks.push({ t, rho: (r - maxRho) * RHO_STEP, votes: v })
    }
  }
  peaks.sort((a, b) => b.votes - a.votes)

  const lines: Line[] = []
  const taken: { theta: number; rho: number }[] = []
  for (const peak of peaks) {
    if (lines.length >= 80) break
    const theta = (peak.t * Math.PI) / THETA_BINS
    if (taken.some((q) => angleDiff(q.theta, theta) < 2 * DEG && Math.abs(q.rho - peak.rho) < 8)) continue
    taken.push({ theta, rho: peak.rho })

    // The edge pixels that support this peak, by position along the line.
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    const support: { x: number; y: number; t: number }[] = []
    for (let k = 0; k < xs.length; k++) {
      const x = xs[k]! - cx
      const y = ys[k]! - cy
      if (Math.abs(x * c + y * s - peak.rho) > RHO_STEP) continue
      if (angleDiff(thetas[k]!, theta) > 5 * DEG) continue
      support.push({ x, y, t: -x * s + y * c })
    }
    if (support.length < minVotes * 0.6) continue
    // Keep the longest unbroken run: real lines are continuous, texture (foam, leaves) only lines up by chance.
    support.sort((p, q) => p.t - q.t)
    let runStart = 0
    let bestStart = 0
    let bestEnd = 0
    for (let k = 1; k <= support.length; k++) {
      if (k === support.length || support[k]!.t - support[k - 1]!.t > MAX_GAP) {
        if (support[k - 1]!.t - support[runStart]!.t > support[bestEnd]!.t - support[bestStart]!.t) {
          bestStart = runStart
          bestEnd = k - 1
        }
        runStart = k
      }
    }
    const length = support[bestEnd]!.t - support[bestStart]!.t
    if (length < minVotes) continue
    // Refine: least-squares fit over that run.
    const run = support.slice(bestStart, bestEnd + 1)
    const n = run.length
    // A run must be mostly edge, not a sparse dotted trail.
    if (n < length * 0.5) continue
    let sx = 0
    let sy = 0
    const px: number[] = []
    const py: number[] = []
    for (const p of run) {
      px.push(p.x)
      py.push(p.y)
      sx += p.x
      sy += p.y
    }
    const mx = sx / n
    const my = sy / n
    let sxx = 0
    let sxy = 0
    let syy = 0
    for (let k = 0; k < n; k++) {
      const dx = px[k]! - mx
      const dy = py[k]! - my
      sxx += dx * dx
      sxy += dx * dy
      syy += dy * dy
    }
    // Principal direction of the supporting pixels.
    const dirAngle = 0.5 * Math.atan2(2 * sxy, sxx - syy)
    const dx = Math.cos(dirAngle)
    const dy = Math.sin(dirAngle)
    const a = -dy
    const b = dx
    const nmx = mx / L
    const nmy = my / L
    let angle = Math.atan2(dy, dx)
    if (angle < 0) angle += Math.PI
    if (angle >= Math.PI) angle -= Math.PI
    // Neighbouring peaks often refine to the same segment: count it once.
    if (lines.some((l) => angleDiff(l.angle, angle) < 1 * DEG && Math.hypot(l.mx - nmx, l.my - nmy) < 0.01)) continue
    lines.push({ a, b, c: -(a * nmx + b * nmy), mx: nmx, my: nmy, weight: length / L, angle })
  }
  return lines
}

type Vec3 = [number, number, number]

function cross(p: Vec3, q: Vec3): Vec3 {
  return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
}

function normalize(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

/** Angle between a line and the direction from its midpoint to the vanishing point `v` (homogeneous). */
function vpError(line: Line, v: Vec3): number {
  let dx: number
  let dy: number
  if (Math.abs(v[2]) < 1e-9) {
    dx = v[0]
    dy = v[1]
  } else {
    dx = v[0] / v[2] - line.mx
    dy = v[1] / v[2] - line.my
  }
  let a = Math.atan2(dy, dx)
  if (a < 0) a += Math.PI
  return angleDiff(a, line.angle)
}

/** Eigenvector of the smallest eigenvalue of a symmetric 3×3 (Jacobi). */
function smallestEigenvector(m: number[]): Vec3 {
  const a = m.slice()
  const v = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const apq = a[p * 3 + q]!
      off += Math.abs(apq)
      if (Math.abs(apq) < 1e-15) continue
      const app = a[p * 3 + p]!
      const aqq = a[q * 3 + q]!
      const phi = 0.5 * Math.atan2(2 * apq, aqq - app)
      const c = Math.cos(phi)
      const s = Math.sin(phi)
      for (let k = 0; k < 3; k++) {
        const akp = a[k * 3 + p]!
        const akq = a[k * 3 + q]!
        a[k * 3 + p] = c * akp - s * akq
        a[k * 3 + q] = s * akp + c * akq
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p * 3 + k]!
        const aqk = a[q * 3 + k]!
        a[p * 3 + k] = c * apk - s * aqk
        a[q * 3 + k] = s * apk + c * aqk
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k * 3 + p]!
        const vkq = v[k * 3 + q]!
        v[k * 3 + p] = c * vkp - s * vkq
        v[k * 3 + q] = s * vkp + c * vkq
      }
    }
    if (off < 1e-12) break
  }
  let best = 0
  for (let k = 1; k < 3; k++) if (a[k * 4]! < a[best * 4]!) best = k
  return normalize([v[best]!, v[3 + best]!, v[6 + best]!])
}

const INLIER = 1.5 * DEG

/** Vanishing point of a family of lines (RANSAC over pairs, then least squares), or null. */
function vanishingPoint(lines: Line[]): { v: Vec3; weight: number; count: number; spreadX: number; spreadY: number } | null {
  if (lines.length < 2) return null
  const homog = lines.map((l) => [l.a, l.b, l.c] as Vec3)
  let best: { v: Vec3; score: number } | null = null
  const n = Math.min(lines.length, 40)
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const v = cross(homog[i]!, homog[j]!)
      if (Math.hypot(v[0], v[1], v[2]) < 1e-12) continue
      let score = 0
      for (const line of lines) if (vpError(line, v) < INLIER) score += line.weight
      if (!best || score > best.score) best = { v, score }
    }
  }
  if (!best) return null
  const inliers = lines.filter((l) => vpError(l, best!.v) < INLIER)
  if (inliers.length < 2) return null
  const m = new Array(9).fill(0) as number[]
  for (const l of inliers) {
    const h: Vec3 = [l.a, l.b, l.c]
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c]! += l.weight * h[r]! * h[c]!
  }
  const xs = inliers.map((l) => l.mx)
  const ys = inliers.map((l) => l.my)
  return {
    v: smallestEigenvector(m),
    weight: inliers.reduce((s, l) => s + l.weight, 0),
    count: inliers.length,
    spreadX: Math.max(...xs) - Math.min(...xs),
    spreadY: Math.max(...ys) - Math.min(...ys),
  }
}

/**
 * The angle most of the line length agrees on: each line scores the squared
 * length of all lines within half a degree of it, so one long horizon beats
 * many short waves or texture edges.
 */
function dominantAngle(values: { v: number; w: number }[]): { v: number; score: number } {
  const window = 0.5 * DEG
  let best = { score: -1, v: 0 }
  for (const a of values) {
    let score = 0
    let sum = 0
    let weight = 0
    for (const b of values) {
      if (Math.abs(b.v - a.v) > window) continue
      score += b.w * b.w
      sum += b.v * b.w
      weight += b.w
    }
    if (score > best.score) best = { score, v: sum / weight }
  }
  return best
}

/** Lines within `range` of horizontal (axis 0) or vertical (axis π/2). */
function family(lines: Line[], axis: number, range: number): Line[] {
  return lines.filter((l) => angleDiff(l.angle, axis) < range)
}

/** Roll (degrees) that levels the strongest horizontals, or the verticals when there are none. */
function levelRoll(lines: Line[]): number | null {
  const horizontals = family(lines, 0, 20 * DEG)
  const verticals = family(lines, Math.PI / 2, 20 * DEG)
  const signed = (angle: number, axis: number) => {
    let d = angle - axis
    if (d > Math.PI / 2) d -= Math.PI
    if (d < -Math.PI / 2) d += Math.PI
    return d
  }
  const h = horizontals.length > 0 ? dominantAngle(horizontals.map((l) => ({ v: signed(l.angle, 0), w: l.weight }))) : null
  const v =
    verticals.length > 0 ? dominantAngle(verticals.map((l) => ({ v: signed(l.angle, Math.PI / 2), w: l.weight }))) : null
  // Whichever family has the stronger agreeing lines sets the level: a horizon, or a tower.
  const pick = h && (!v || h.score >= v.score) ? h : v
  if (!pick) return null
  // Rotating by α turns a line at φ into φ + α (y down, so this is clockwise on screen).
  return -pick.v / DEG
}

/** Minimum total line weight (in long edges) for a vanishing point to count. */
const MIN_FAMILY_WEIGHT = 0.4
/** How far apart (in long edges) the lines behind a vanishing point must be. */
const MIN_SPREAD = 0.3

/**
 * Camera angles that straighten the photo for an Upright mode, or null when
 * there are not enough straight lines to tell.
 */
export function solveUpright(lines: Line[], mode: Exclude<UprightMode, 'off'>): Angles | null {
  const level = levelRoll(lines)
  if (mode === 'level') return level === null ? null : { pitch: 0, yaw: 0, roll: clampDeg(level, 15) }

  const vertical = vanishingPoint(family(lines, Math.PI / 2, 22 * DEG))
  // Convergence read from a few lines bunched together is noise: they must span the photo.
  if (!vertical || vertical.weight < MIN_FAMILY_WEIGHT || vertical.count < 3 || vertical.spreadX < MIN_SPREAD) {
    return level === null ? null : { pitch: 0, yaw: 0, roll: clampDeg(level, 15) }
  }
  // Direction of the vertical vanishing point, pointing down the image.
  let d = vertical.v
  if (d[1] < 0) d = [-d[0], -d[1], -d[2]]
  const roll = Math.atan2(d[0], d[1])
  const yAfterRoll = Math.hypot(d[0], d[1])
  const pitch = Math.atan2(-d[2], yAfterRoll)
  if (Math.abs(pitch) > 40 * DEG || Math.abs(roll) > 20 * DEG) {
    return level === null ? null : { pitch: 0, yaw: 0, roll: clampDeg(level, 15) }
  }
  const result: Angles = { pitch: pitch / DEG, yaw: 0, roll: roll / DEG }
  if (mode === 'vertical') return result

  const horizontal = vanishingPoint(family(lines, 0, 35 * DEG))
  if (!horizontal || horizontal.weight < MIN_FAMILY_WEIGHT || horizontal.count < 3 || horizontal.spreadY < MIN_SPREAD) {
    return result
  }
  // Carry the horizontal vanishing direction through roll and pitch, then yaw it to infinity.
  const R = perspectiveRotation(result.pitch, 0, result.roll)
  const hv = horizontal.v
  let h: Vec3 = [
    R[0] * hv[0] + R[1] * hv[1] + R[2] * hv[2],
    R[3] * hv[0] + R[4] * hv[1] + R[5] * hv[2],
    R[6] * hv[0] + R[7] * hv[1] + R[8] * hv[2],
  ]
  if (h[0] < 0) h = [-h[0], -h[1], -h[2]]
  const yaw = Math.atan2(h[2], h[0]) / DEG
  // Auto stays gentle: a strong sideways correction stretches the photo more than it helps.
  if (mode === 'auto' && Math.abs(yaw) > 20) return result
  if (Math.abs(yaw) > 40) return result
  return { ...result, yaw }
}

function clampDeg(v: number, max: number): number {
  return Math.min(max, Math.max(-max, v))
}

/* ——— Chromatic aberration ——— */

function bilinear(data: Float32Array, w: number, h: number, x: number, y: number): number {
  const fx = Math.min(w - 1, Math.max(0, x - 0.5))
  const fy = Math.min(h - 1, Math.max(0, y - 0.5))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(w - 1, x0 + 1)
  const y1 = Math.min(h - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0
  const top = data[y0 * w + x0]! + (data[y0 * w + x1]! - data[y0 * w + x0]!) * tx
  const bottom = data[y1 * w + x0]! + (data[y1 * w + x1]! - data[y1 * w + x0]!) * tx
  return top + (bottom - top) * ty
}

const PROFILE = 13
const SHIFT_STEPS = 31
const SHIFT_MAX = 1.5

function normalizeProfile(p: Float32Array): boolean {
  let mean = 0
  for (let i = 0; i < p.length; i++) mean += p[i]!
  mean /= p.length
  let varSum = 0
  for (let i = 0; i < p.length; i++) {
    p[i] = p[i]! - mean
    varSum += p[i]! * p[i]!
  }
  const sd = Math.sqrt(varSum / p.length)
  if (sd < 1e-3) return false
  for (let i = 0; i < p.length; i++) p[i] = p[i]! / sd
  return true
}

/**
 * Lateral chromatic aberration: how much bigger red and blue are than green
 * (as a scale around the centre, e.g. 0.001 = 0.1 %). Measured along strong
 * edges that run across the radius, where colour fringes show.
 */
export function estimateChromaticAberration(img: ChannelImage): { red: number; blue: number } | null {
  const { width: w, height: h, r, g, b, alpha } = img
  const { gx, gy } = sobel(g, w, h)
  const cx = w / 2
  const cy = h / 2
  const half = Math.hypot(cx, cy)
  const candidates: { x: number; y: number; m: number }[] = []
  for (let y = 4; y < h - 4; y += 1) {
    for (let x = 4; x < w - 4; x += 1) {
      const i = y * w + x
      if (alpha[i]! < 255) continue
      const m = Math.hypot(gx[i]!, gy[i]!)
      if (m < 0.04) continue
      const rx = x + 0.5 - cx
      const ry = y + 0.5 - cy
      const rad = Math.hypot(rx, ry)
      if (rad < half * 0.3) continue
      // The edge must cross the radius: its gradient points along it.
      if (Math.abs(gx[i]! * rx + gy[i]! * ry) / (m * rad) < 0.85) continue
      candidates.push({ x: x + 0.5, y: y + 0.5, m })
    }
  }
  if (candidates.length < 40) return null
  candidates.sort((a, bb) => bb.m - a.m)
  const picked = candidates.slice(0, 4000)

  const shiftFor = (channel: Float32Array) => {
    let num = 0
    let den = 0
    const ref = new Float32Array(PROFILE)
    const test = new Float32Array(PROFILE)
    for (const p of picked) {
      const rx = p.x - cx
      const ry = p.y - cy
      const rad = Math.hypot(rx, ry)
      const ex = rx / rad
      const ey = ry / rad
      for (let k = 0; k < PROFILE; k++) {
        const t = (k - (PROFILE - 1) / 2) * 0.5
        ref[k] = bilinear(g, w, h, p.x + ex * t, p.y + ey * t)
      }
      if (!normalizeProfile(ref)) continue
      const costs = new Float32Array(SHIFT_STEPS).fill(Infinity)
      let best = -1
      for (let s = 0; s < SHIFT_STEPS; s++) {
        const d = -SHIFT_MAX + (s / (SHIFT_STEPS - 1)) * 2 * SHIFT_MAX
        for (let k = 0; k < PROFILE; k++) {
          const t = (k - (PROFILE - 1) / 2) * 0.5 + d
          test[k] = bilinear(channel, w, h, p.x + ex * t, p.y + ey * t)
        }
        if (!normalizeProfile(test)) continue
        let cost = 0
        for (let k = 0; k < PROFILE; k++) cost += (test[k]! - ref[k]!) ** 2
        costs[s] = cost
        if (best < 0 || cost < costs[best]!) best = s
      }
      if (best <= 0 || best >= SHIFT_STEPS - 1) continue
      const bestCost = costs[best]!
      // Parabola through the minimum and its neighbours: sub-step precision.
      const c0 = costs[best - 1]!
      const c2 = costs[best + 1]!
      const curve = c0 - 2 * bestCost + c2
      const frac = curve > 1e-9 ? (0.5 * (c0 - c2)) / curve : 0
      const step = (2 * SHIFT_MAX) / (SHIFT_STEPS - 1)
      const bestShift = -SHIFT_MAX + (best + Math.max(-0.5, Math.min(0.5, frac))) * step
      // A shift at the end of the search range is no answer.
      if (Math.abs(bestShift) >= SHIFT_MAX - 1e-6 || bestCost > PROFILE * 0.5) continue
      num += bestShift * rad
      den += rad * rad
    }
    return den > 0 ? num / den : 0
  }
  return { red: shiftFor(r), blue: shiftFor(b) }
}
