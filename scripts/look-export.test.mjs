import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_EDITS, cloneEdits } from '../src/types/edits.ts'
import { cubeFromEdits, lookEditsForLut, xmpFromEdits } from '../src/lib/lookExport.ts'
import { parseXmpToEdits } from '../src/lib/xmpPreset.ts'
import { parseCubeLut, applyLutToImageData } from '../src/lib/cubeLut.ts'
import { bakeGlobalLookLut } from '../src/lib/imageProcessing.ts'

function close(a, b, eps, label) {
  assert.ok(Math.abs(a - b) <= eps, `${label}: ${a} vs ${b}`)
}

test('XMP export round-trips through the Lightframes importer', () => {
  const edits = cloneEdits(DEFAULT_EDITS)
  edits.exposure = 0.45
  edits.contrast = 18
  edits.highlights = -22
  edits.shadows = 14
  edits.whites = 8
  edits.blacks = -6
  edits.temperature = 12
  edits.tint = -7
  edits.vibrance = 16
  edits.saturation = -9
  edits.texture = 11
  edits.clarity = 7
  edits.dehaze = 5
  edits.vignette = -18
  edits.vignetteMidpoint = 42
  edits.grain = 20
  edits.grainSize = 30
  edits.sharpening = 40
  edits.noiseReduction = 12
  edits.colorNoiseReduction = 9
  edits.hsl.oranges = { hue: 8, saturation: -12, luminance: 6 }
  edits.toneCurve = {
    points: [
      { x: 0, y: 0.04 },
      { x: 0.5, y: 0.56 },
      { x: 1, y: 0.97 },
    ],
  }
  edits.colorGrading.shadows = { hue: 210, saturation: 18, luminance: -4 }
  edits.colorGrading.highlights = { hue: 42, saturation: 14, luminance: 3 }
  const parsed = parseXmpToEdits(xmpFromEdits('Harbour dusk', edits))
  close(parsed.exposure, edits.exposure, 0.011, 'exposure')
  close(parsed.contrast, edits.contrast, 0.1, 'contrast')
  close(parsed.highlights, edits.highlights, 0.1, 'highlights')
  close(parsed.shadows, edits.shadows, 0.1, 'shadows')
  close(parsed.temperature, edits.temperature, 0.1, 'temperature')
  close(parsed.tint, edits.tint, 0.1, 'tint')
  close(parsed.vibrance, edits.vibrance, 0.1, 'vibrance')
  close(parsed.saturation, edits.saturation, 0.1, 'saturation')
  close(parsed.hsl.oranges.hue, 8, 0.1, 'hsl hue')
  close(parsed.hsl.oranges.saturation, -12, 0.1, 'hsl sat')
  close(parsed.colorGrading.shadows.hue, 210, 0.1, 'grade hue')
  close(parsed.colorGrading.shadows.saturation, 18, 0.1, 'grade sat')
  close(parsed.vignette, -18, 0.1, 'vignette')
  close(parsed.toneCurve.points[1].y, 0.56, 0.01, 'curve')
})

test('a baked 33 cube parses and matches the global look on a sample grid', () => {
  const edits = cloneEdits(DEFAULT_EDITS)
  edits.exposure = 0.35
  edits.contrast = 20
  edits.temperature = 15
  edits.saturation = 12
  const text = cubeFromEdits('Warm lift', edits)
  assert.match(text, /LUT_3D_SIZE 33/)
  assert.match(text, /Local masks, retouch/)
  const lut = parseCubeLut(text)
  assert.equal(lut.size, 33)
  const baked = bakeGlobalLookLut(lookEditsForLut(edits), 33)
  assert.equal(baked.data.length, lut.data.length)
  for (let i = 0; i < baked.data.length; i++) {
    close(lut.data[i], baked.data[i], 1e-5, `lut ${i}`)
  }

  const width = 6
  const height = 4
  const src = new Uint8ClampedArray(width * height * 4)
  for (let i = 0, p = 0; i < width * height; i++, p += 4) {
    src[p] = (i * 37) % 256
    src[p + 1] = (i * 19) % 256
    src[p + 2] = (i * 53) % 256
    src[p + 3] = 255
  }
  const graded = bakeGlobalLookLut(lookEditsForLut(edits), 33)
  const image = { data: new Uint8ClampedArray(src), width, height }
  applyLutToImageData(image, { size: graded.size, data: graded.data }, 1)
  // Identity corners of a 33 LUT stay near the developed corners of the same look.
  const black = applyOne(0, 0, 0, graded)
  const white = applyOne(255, 255, 255, graded)
  assert.ok(black[0] < 40 && black[1] < 40 && black[2] < 40)
  assert.ok(white[0] > 180 && white[1] > 180 && white[2] > 180)
})

function applyOne(r, g, b, lut) {
  const image = { data: new Uint8ClampedArray([r, g, b, 255]), width: 1, height: 1 }
  applyLutToImageData(image, lut, 1)
  return [image.data[0], image.data[1], image.data[2]]
}
