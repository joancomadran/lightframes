import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import sharp from 'sharp'
import { decodeImageFile } from '../src/decode.ts'
import { developPhoto, autoEditParams, defaultEdits, encodeImage } from '../src/engine.ts'
import { readExifWithoutGps } from '../src/exif.ts'
import { unsupportedReason } from '../src/formats.ts'
import { installCanvasPolyfill } from '../src/polyfill.ts'
import { applyPresetToEdits, listBuiltInPresets, loadPreset } from '../src/presets.ts'
import { applyAdjustmentPatch } from '../src/session.ts'

installCanvasPolyfill()

const sample = fileURLToPath(new URL('../../../public/samples/twelve-apostles.jpg', import.meta.url))
const cube = fileURLToPath(
  new URL('../../../public/downloads/free-presets-pack/coastal-mist/coastal-mist.cube', import.meta.url),
)
const xmp = fileURLToPath(
  new URL('../../../public/downloads/free-presets-pack/coastal-mist/coastal-mist.xmp', import.meta.url),
)

test('RAW and HEIC paths are rejected with a clear message', () => {
  assert.match(unsupportedReason('/photos/shot.cr2') ?? '', /RAW files are not supported yet/)
  assert.match(unsupportedReason('/photos/shot.dng') ?? '', /RAW files are not supported yet/)
  assert.match(unsupportedReason('/photos/shot.heic') ?? '', /HEIC\/HEIF is not supported yet/)
  assert.equal(unsupportedReason('/photos/shot.jpg'), null)
})

test('decode applies the engine canvas path and develop changes pixels', async () => {
  const decoded = await decodeImageFile(sample)
  assert.ok(decoded.width > 100)
  const identity = developPhoto(decoded.canvas, defaultEdits(), 256)
  const auto = autoEditParams(decoded.canvas, defaultEdits())
  const edited = developPhoto(decoded.canvas, auto, 256)
  assert.equal(identity.width, edited.width)
  let changed = 0
  for (let i = 0; i < identity.data.length; i += 16) {
    if (identity.data[i] !== edited.data[i]) changed++
  }
  assert.ok(changed > 10, 'auto edit should change pixels')
})

test('list_presets includes 25 built-in filters and 8 CC0 looks', () => {
  const presets = listBuiltInPresets()
  assert.equal(presets.filter((p) => p.group === 'builtin').length, 25)
  assert.equal(presets.filter((p) => p.group === 'cc0').length, 8)
})

test('xmp and cube presets load through the web parsers', async () => {
  const fromXmp = await loadPreset({ path: xmp })
  const fromCube = await loadPreset({ path: cube })
  assert.ok(fromXmp.edits)
  assert.ok(fromCube.edits.lut)
  const blended = applyPresetToEdits(defaultEdits(), fromCube, 50)
  assert.equal(blended.lutMix, 0.5)
})

test('apply_adjustments clamps to slider ranges', () => {
  const next = applyAdjustmentPatch(defaultEdits(), { exposure: 9, contrast: -400, vignetteMidpoint: 40 })
  assert.equal(next.exposure, 2)
  assert.equal(next.contrast, -100)
  assert.equal(next.vignetteMidpoint, 40)
})

test('EXIF reader omits GPS', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lf-exif-'))
  const path = join(dir, 'gps.jpg')
  const bytes = await sharp({
    create: { width: 32, height: 24, channels: 3, background: '#8899aa' },
  })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'X100' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 23/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 10/1 0/1' },
    })
    .toBuffer()
  await writeFile(path, bytes)
  const decoded = await decodeImageFile(path)
  const exif = readExifWithoutGps(decoded.bytes)
  assert.equal(exif.Make, 'TestCam')
  assert.equal(exif.Model, 'X100')
  assert.equal('GPSLatitude' in exif, false)
  assert.equal(JSON.stringify(exif).includes('GPS'), false)
})

test('encode writes jpeg png and webp', async () => {
  const decoded = await decodeImageFile(sample)
  const developed = developPhoto(decoded.canvas, defaultEdits(), 64)
  const jpeg = await encodeImage(developed, 'jpeg', 80)
  const png = await encodeImage(developed, 'png', 80)
  const webp = await encodeImage(developed, 'webp', 80)
  assert.equal(jpeg[0], 0xff)
  assert.equal(png[0], 0x89)
  assert.equal(webp.slice(8, 12).toString(), 'WEBP')
})
