import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultTransform } from '../src/types/edits.ts'
import { perspectiveRotation, prepareWarp, warpRgba } from '../src/lib/lensGeometry.ts'
import { detectLines, solveUpright } from '../src/lib/upright.ts'

const W = 900
const H = 600

/** A building-like grid: dark lines every 60 px on white, with some noise-free texture. */
function grid() {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const line = x % 75 < 3 || y % 75 < 3
      const v = line ? 30 : 220
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
  }
  return data
}

function channels(rgba) {
  const n = W * H
  const img = {
    width: W,
    height: H,
    r: new Float32Array(n),
    g: new Float32Array(n),
    b: new Float32Array(n),
    alpha: new Uint8Array(n),
  }
  for (let i = 0; i < n; i++) {
    img.r[i] = rgba[i * 4] / 255
    img.g[i] = rgba[i * 4 + 1] / 255
    img.b[i] = rgba[i * 4 + 2] / 255
    img.alpha[i] = rgba[i * 4 + 3]
  }
  return img
}

/** The grid as a camera turned by `angles` would see it (pure rotation about the centre, no recentring). */
function tilted({ pitch, yaw, roll }) {
  const R = perspectiveRotation(pitch, yaw, roll)
  const src = grid()
  const out = new Uint8ClampedArray(W * H * 4)
  const L = Math.max(W, H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - W / 2) / L
      const v = (y + 0.5 - H / 2) / L
      // Rᵀ · (u, v, 1)
      const rx = R[0] * u + R[3] * v + R[6]
      const ry = R[1] * u + R[4] * v + R[7]
      const rz = R[2] * u + R[5] * v + R[8]
      const fx = (rx / rz) * L + W / 2
      const fy = (ry / rz) * L + H / 2
      const i = (y * W + x) * 4
      if (fx < 0 || fy < 0 || fx >= W || fy >= H) continue
      // Antialiased like a real photo: average a 4×4 patch of the sharp grid.
      let sum = 0
      for (let a = 0; a < 4; a++) {
        for (let b = 0; b < 4; b++) {
          const gx = Math.min(W - 1, Math.max(0, Math.floor(fx + (a - 1.5) / 4)))
          const gy = Math.min(H - 1, Math.max(0, Math.floor(fy + (b - 1.5) / 4)))
          sum += src[(gy * W + gx) * 4 + 1]
        }
      }
      out[i] = out[i + 1] = out[i + 2] = sum / 16
      out[i + 3] = 255
    }
  }
  return out
}

test('forward and inverse maps agree with lens and perspective together', () => {
  const transform = { ...createDefaultTransform(), vertical: 40, horizontal: -25, rotate: 3, aspect: 20, offsetX: 10 }
  const lens = { distortion: 45, caRed: 0, caBlue: 0, vignetting: 0 }
  const warp = prepareWarp(lens, transform, W, H)
  const pt = new Float64Array(2)
  for (const [x, y] of [
    [100, 80],
    [450, 300],
    [880, 590],
    [20, 500],
  ]) {
    assert.ok(warp.toSource(x, y, pt))
    const sx = pt[0]
    const sy = pt[1]
    assert.ok(warp.fromSource(sx, sy, pt))
    assert.ok(Math.abs(pt[0] - x) < 1e-3 && Math.abs(pt[1] - y) < 1e-3, `round trip at ${x},${y}: ${pt[0]},${pt[1]}`)
  }
})

test('constrain zooms in until no corner is empty', () => {
  const transform = { ...createDefaultTransform(), vertical: 60 }
  const warp = prepareWarp(undefined, transform, W, H)
  const pt = new Float64Array(2)
  for (const [x, y] of [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ]) {
    assert.ok(warp.toSource(x, y, pt))
    assert.ok(pt[0] >= -0.6 && pt[0] <= W + 0.6 && pt[1] >= -0.6 && pt[1] <= H + 0.6, `corner ${x},${y} → ${pt}`)
  }
})

test('neutral settings make no warp', () => {
  assert.equal(prepareWarp(undefined, createDefaultTransform(), W, H), null)
  assert.equal(prepareWarp({ distortion: 0, caRed: 0, caBlue: 0, vignetting: 0 }, undefined, W, H), null)
})

/** Run the photo through the correction Upright found and measure what is left. */
function residual(rgba, angles) {
  const transform = { ...createDefaultTransform(), upright: 'full', uprightAngles: angles, constrain: false }
  const fixed = warpRgba(rgba, W, H, prepareWarp(undefined, transform, W, H))
  const lines = detectLines(channels(fixed)).filter((l) => l.weight > 0.25)
  // Weighted mean angle error of the long lines near an axis.
  const off = (axis) => {
    let sum = 0
    let weight = 0
    for (const l of lines) {
      const d = Math.abs(l.angle - axis) % Math.PI
      const err = Math.min(d, Math.PI - d)
      if (err > 0.5) continue
      sum += ((err * 180) / Math.PI) * l.weight
      weight += l.weight
    }
    return weight > 0 ? sum / weight : Infinity
  }
  return { vertical: off(Math.PI / 2), horizontal: off(0) }
}

test('Upright vertical makes converging verticals parallel and upright', () => {
  const photo = tilted({ pitch: 12, yaw: 0, roll: 2 })
  const found = solveUpright(detectLines(channels(photo)), 'vertical')
  assert.ok(found, 'found a correction')
  assert.ok(Math.abs(found.pitch + 12) < 1.5, `pitch ${found.pitch}`)
  const left = residual(photo, found)
  assert.ok(left.vertical < 0.5, `verticals still off by ${left.vertical}°`)
})

test('Upright full straightens verticals and horizontals', () => {
  const photo = tilted({ pitch: -8, yaw: 10, roll: 0 })
  const found = solveUpright(detectLines(channels(photo)), 'full')
  assert.ok(found)
  assert.notEqual(found.yaw, 0)
  const left = residual(photo, found)
  assert.ok(left.vertical < 0.5, `verticals still off by ${left.vertical}°`)
  assert.ok(left.horizontal < 0.5, `horizontals still off by ${left.horizontal}°`)
})

test('Upright level only rotates', () => {
  const lines = detectLines(channels(tilted({ pitch: 0, yaw: 0, roll: -4 })))
  const found = solveUpright(lines, 'level')
  assert.ok(found)
  assert.equal(found.pitch, 0)
  assert.ok(Math.abs(found.roll - 4) < 0.7, `roll ${found.roll}`)
})

test('measures lateral chromatic aberration', async () => {
  const { estimateChromaticAberration } = await import('../src/lib/upright.ts')
  // Soft edges at random positions, as in a photo: a regular grid lines every edge up on the same
  // sub-pixel phase, and interpolation bias then stops averaging out.
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const xs = []
  const ys = []
  for (let x = 10; x < W; x += 15 + rnd() * 40) xs.push(x)
  for (let y = 10; y < H; y += 15 + rnd() * 40) ys.push(y)
  const sig = (t) => 1 / (1 + Math.exp(-t / 0.6))
  const band = (v, edges) => edges.reduce((sum, e, i) => sum + (i % 2 ? -1 : 1) * sig(v - e), 0)
  /** The pattern scaled by `s` around the centre, one channel. */
  const scaled = (s) => {
    const out = new Float32Array(W * H)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const fx = (x + 0.5 - W / 2) / s + W / 2
        const fy = (y + 0.5 - H / 2) / s + H / 2
        out[y * W + x] = 0.15 + 0.35 * band(fx, xs) + 0.35 * band(fy, ys)
      }
    }
    return out
  }
  const img = {
    width: W,
    height: H,
    r: scaled(1.0015),
    g: scaled(1),
    b: scaled(0.999),
    alpha: new Uint8Array(W * H).fill(255),
  }
  const found = estimateChromaticAberration(img)
  assert.ok(found)
  assert.ok(Math.abs(found.red - 0.0015) < 0.00015, `red ${found.red}`)
  assert.ok(Math.abs(found.blue + 0.001) < 0.00015, `blue ${found.blue}`)
})

test('retouch overlays map through lens and perspective both ways', async () => {
  const { frameToSource, sourceToFrame } = await import('../src/lib/heal.ts')
  const geo = {
    width: 4000,
    height: 3000,
    rotate: 90,
    crop: { x: 0.1, y: 0.05, width: 0.7, height: 0.8, straighten: 4 },
    lens: { distortion: -30, caRed: 0, caBlue: 0, vignetting: 0 },
    transform: { ...createDefaultTransform(), vertical: -35, horizontal: 12 },
  }
  for (const [u, v] of [
    [0.5, 0.5],
    [0.1, 0.2],
    [0.9, 0.85],
  ]) {
    const s = frameToSource(geo, u, v)
    const back = sourceToFrame(geo, s.x, s.y)
    assert.ok(Math.abs(back.x - u) < 1e-4 && Math.abs(back.y - v) < 1e-4, `${u},${v} → ${back.x},${back.y}`)
  }
})
