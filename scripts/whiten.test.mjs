import test from 'node:test'
import assert from 'node:assert/strict'
import { whitenPixel } from '../src/lib/imageProcessing.ts'

const px = (rgb) => rgb.map((v) => v / 255)
const yellowness = ([r, g, b]) => (r + g) / 2 - b
const AMOUNT = 0.6 // the Teeth brush default

test('whitening takes most of the yellow out of teeth, the yellowest included', () => {
  for (const teeth of [[232, 218, 190], [215, 182, 145], [222, 192, 125], [140, 118, 92]]) {
    const before = px(teeth)
    const after = whitenPixel(...before, AMOUNT)
    assert.ok(yellowness(after) < yellowness(before) * 0.45, `${teeth} keeps too much yellow`)
    assert.ok(after[0] + after[1] + after[2] >= before[0] + before[1] + before[2], `${teeth} got darker`)
  }
})

test('lips, gums and skin under the brush barely change', () => {
  for (const other of [[180, 90, 95], [190, 110, 110], [222, 170, 140]]) {
    const before = px(other)
    const after = whitenPixel(...before, AMOUNT)
    const moved = Math.max(...after.map((v, i) => Math.abs(v - before[i])))
    assert.ok(moved < 0.02, `${other} moved by ${moved.toFixed(3)}`)
  }
})

test('zero amount leaves the pixel alone', () => {
  assert.deepEqual(whitenPixel(0.9, 0.8, 0.6, 0), [0.9, 0.8, 0.6])
})
