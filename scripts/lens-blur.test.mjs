import test from 'node:test'
import assert from 'node:assert/strict'
import { applyLensBlur, confusion } from '../src/lib/lensBlur.ts'
import { toSquare } from '../src/lib/depth.ts'
import { autoFocusDepth, depthAt } from '../src/lib/imageProcessing.ts'
import { cloneEdits, DEFAULT_EDITS, isNeutralEdits, needsDepth, normalizeEdits, normalizeLensBlur } from '../src/types/edits.ts'
import { toolsForEditPatch } from '../src/lib/analytics.ts'
import { pasteGroups } from '../src/lib/pasteEdits.ts'

const W = 200
const H = 120

/** Fine black-and-white stripes, so blur shows as grey. */
function stripes() {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const v = x % 4 < 2 ? 0 : 255
      data[i] = data[i + 1] = data[i + 2] = v
      data[i + 3] = 255
    }
  }
  return data
}

/** Left half near (255), right half far (0). */
function halves() {
  const depth = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) depth[y * W + x] = 255
  return depth
}

/** How far a region strays from pure black or white: 0 when sharp, near 127 when fully blurred. */
function greyness(data, x0, x1) {
  let sum = 0
  let n = 0
  for (let y = 10; y < H - 10; y++) {
    for (let x = x0; x < x1; x++) {
      const v = data[(y * W + x) * 4]
      sum += Math.min(v, 255 - v)
      n++
    }
  }
  return sum / n
}

test('confusion is zero inside the sharp range and grows with depth distance', () => {
  assert.equal(confusion(0.5, 0.5, 20), 0)
  assert.equal(confusion(0.55, 0.5, 20), 0)
  const mid = confusion(0.75, 0.5, 20)
  assert.ok(mid > 0 && mid < 1)
  assert.equal(confusion(0, 1, 0), 1)
  assert.ok(confusion(0.2, 0.5, 0) > confusion(0.4, 0.5, 0))
})

test('focusing near keeps the near half sharp and blurs the far half', () => {
  const data = stripes()
  applyLensBlur({ data, width: W, height: H }, halves(), 1, { amount: 60, range: 10 })
  assert.ok(greyness(data, 10, 80) < 1, 'near half stays sharp')
  assert.ok(greyness(data, 120, 190) > 80, 'far half is blurred')
})

test('focusing far blurs the near half instead', () => {
  const data = stripes()
  applyLensBlur({ data, width: W, height: H }, halves(), 0, { amount: 60, range: 10 })
  assert.ok(greyness(data, 120, 190) < 1)
  assert.ok(greyness(data, 10, 80) > 80)
})

test('a sharp subject does not bleed into the blurred background next to it', () => {
  const width = 200
  const height = 100
  const data = new Uint8ClampedArray(width * height * 4)
  const depth = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const subject = x < 100
      data[i] = subject ? 255 : 0
      data[i + 1] = 0
      data[i + 2] = subject ? 0 : 255
      data[i + 3] = 255
      depth[y * width + x] = subject ? 255 : 0
    }
  }
  applyLensBlur({ data, width, height }, depth, 1, { amount: 100, range: 10 })
  // Just right of the edge the background would turn purple if the red subject smeared into it.
  const i = (50 * width + 104) * 4
  assert.ok(data[i] < 40, `red leaked into the background: ${data[i]}`)
})

test('zero amount changes nothing', () => {
  const data = stripes()
  const before = data.slice()
  applyLensBlur({ data, width: W, height: H }, halves(), 1, { amount: 0, range: 10 })
  assert.deepEqual(data, before)
})

test('the depth map resamples to a square and is read back by position', () => {
  const src = new Uint8ClampedArray(40 * 20)
  for (let y = 0; y < 20; y++) for (let x = 0; x < 40; x++) src[y * 40 + x] = x < 20 ? 200 : 20
  const square = toSquare(src, 40, 20, 64)
  assert.equal(square.length, 64 * 64)
  assert.ok(Math.abs(depthAt(square, 0.2, 0.5) - 200 / 255) < 0.02)
  assert.ok(Math.abs(depthAt(square, 0.8, 0.5) - 20 / 255) < 0.02)
})

test('auto focus picks the near end of the depth range', () => {
  const depth = new Uint8Array(1000)
  for (let i = 0; i < 1000; i++) depth[i] = i < 800 ? 30 : 220
  assert.ok(Math.abs(autoFocusDepth(depth) - 220 / 255) < 0.01)
})

test('lens blur edits round-trip, count as edited and need depth', () => {
  assert.equal(needsDepth(DEFAULT_EDITS), false)
  const edits = cloneEdits(DEFAULT_EDITS)
  edits.lensBlur = { amount: 40, range: 20, focus: { x: 0.3, y: 0.6 } }
  assert.equal(needsDepth(edits), true)
  assert.equal(isNeutralEdits(edits), false)
  const copy = cloneEdits(edits)
  assert.deepEqual(copy.lensBlur, edits.lensBlur)
  assert.notEqual(copy.lensBlur.focus, edits.lensBlur.focus)
  const restored = normalizeEdits(JSON.parse(JSON.stringify(edits)))
  assert.deepEqual(restored.lensBlur, edits.lensBlur)
  assert.equal(normalizeLensBlur({ amount: 0, range: 20 }), undefined)
  assert.deepEqual(normalizeLensBlur({ amount: 500, range: -3, focus: { x: 2, y: 'a' } }), { amount: 100, range: 0 })
})

test('lens blur is tracked as its own tool and pasted only when chosen', () => {
  assert.deepEqual(toolsForEditPatch({ lensBlur: { amount: 50, range: 15 } }), ['lens_blur'])
  const source = cloneEdits(DEFAULT_EDITS)
  source.lensBlur = { amount: 50, range: 15 }
  assert.equal(pasteGroups(DEFAULT_EDITS, source, ['light']).lensBlur, undefined)
  assert.deepEqual(pasteGroups(DEFAULT_EDITS, source, ['lensBlur']).lensBlur, { amount: 50, range: 15 })
})
