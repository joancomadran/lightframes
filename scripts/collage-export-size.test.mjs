import test from 'node:test'
import assert from 'node:assert/strict'
import { clampCanvasSize, IOS_MAX_CANVAS_AREA, MAX_CANVAS_AREA, MAX_CANVAS_EDGE } from '../src/lib/canvasLimits.js'

test('keeps small sizes unchanged', () => {
  const out = clampCanvasSize(1080, 1350)
  assert.equal(out.clamped, false)
  assert.equal(out.width, 1080)
  assert.equal(out.height, 1350)
})

test('scales down when edge exceeds browser limit', () => {
  const out = clampCanvasSize(20000, 10000)
  assert.equal(out.clamped, true)
  assert.ok(out.width <= MAX_CANVAS_EDGE)
  assert.ok(out.height <= MAX_CANVAS_EDGE)
})

test('keeps pixel area within browser limit after edge clamp', () => {
  const out = clampCanvasSize(24000, 24000)
  assert.equal(out.clamped, true)
  assert.ok(out.width * out.height <= MAX_CANVAS_AREA)
  assert.ok(out.width <= MAX_CANVAS_EDGE)
  assert.ok(out.height <= MAX_CANVAS_EDGE)
})

test('keeps iPhone and iPad exports within the 16.7M px canvas limit', () => {
  // A 4:5 collage at original size from 24 MP photos.
  const out = clampCanvasSize(5400, 6750, { edge: MAX_CANVAS_EDGE, area: IOS_MAX_CANVAS_AREA })
  assert.equal(out.clamped, true)
  assert.ok(out.width * out.height <= IOS_MAX_CANVAS_AREA)
  assert.ok(Math.abs(out.width / out.height - 0.8) < 0.001)
})

test('3x of a 4:5 collage fits on iPhone and iPad unchanged', () => {
  const out = clampCanvasSize(3240, 4050, { edge: MAX_CANVAS_EDGE, area: IOS_MAX_CANVAS_AREA })
  assert.equal(out.clamped, false)
})
