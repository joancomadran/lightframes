import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { buildExportExif, embedExif, parseSourceExif, withSourceMetadata } from '../src/lib/exifMeta.ts'

const ORIGINAL_EXIF = {
  IFD0: { Make: 'TestCam', Model: 'X100', Copyright: 'Jo Photographer', Orientation: '6', Software: 'Camera FW 1.0' },
  IFD2: {
    FNumber: '28/10',
    ExposureTime: '1/250',
    ISOSpeedRatings: '400',
    DateTimeOriginal: '2026:05:01 10:00:00',
    LensModel: 'Lens 23mm',
    BodySerialNumber: 'SN123456',
    CameraOwnerName: 'Owner Name',
  },
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 23/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 10/1 0/1' },
}

const pixels = () => sharp({ create: { width: 64, height: 48, channels: 3, background: '#808080' } })

async function original(format, options = {}) {
  return new Uint8Array(await pixels().withExif(ORIGINAL_EXIF)[format](options).toBuffer())
}

/** What a canvas export looks like: pixels, no metadata. */
async function bare(format, options = {}) {
  return new Uint8Array(await pixels()[format](options).toBuffer())
}

const text = (bytes) => Buffer.from(bytes).toString('latin1')

/** The TIFF block inside a JPEG's APP1: the same layout a DNG, ARW, NEF or CR2 starts with. */
function app1Tiff(jpeg) {
  const at = text(jpeg).indexOf('Exif\0\0')
  return jpeg.slice(at + 6)
}

/** A little-endian TIFF with one IFD of ASCII fields, as CR3 stores in each CMTn box. */
function asciiTiff(fields) {
  const entries = Object.entries(fields).map(([tag, value]) => [Number(tag), Buffer.from(`${value}\0`, 'latin1')])
  const ifdLength = 2 + entries.length * 12 + 4
  const out = Buffer.alloc(8 + ifdLength + entries.reduce((sum, [, v]) => sum + v.length, 0))
  out.write('II*\0', 0, 'latin1')
  out.writeUInt32LE(8, 4)
  out.writeUInt16LE(entries.length, 8)
  let data = 8 + ifdLength
  entries.forEach(([tag, value], i) => {
    const p = 10 + i * 12
    out.writeUInt16LE(tag, p)
    out.writeUInt16LE(2, p + 2)
    out.writeUInt32LE(value.length, p + 4)
    out.writeUInt32LE(data, p + 8)
    value.copy(out, data)
    data += value.length
  })
  return out
}

function box(type, payload) {
  const header = Buffer.alloc(8)
  header.writeUInt32BE(8 + payload.length)
  header.write(type, 4, 'latin1')
  return Buffer.concat([header, payload])
}

function tagValues(exif) {
  const all = [...exif.ifd0, ...exif.exif, ...exif.gps]
  return new Map(all.map((e) => [e.tag, text(e.value).replace(/\0+$/, '')]))
}

for (const [format, options] of [
  ['jpeg', {}],
  ['png', {}],
  ['webp', {}],
  ['heif', { compression: 'av1' }],
  ['tiff', null],
  ['raf', null],
]) {
  test(`reads camera fields from a ${format} original`, async () => {
    const jpeg = await original('jpeg')
    const bytes =
      format === 'tiff'
        ? app1Tiff(jpeg)
        : format === 'raf'
          ? rafWith(jpeg)
          : await original(format, options)
    const parsed = parseSourceExif(bytes)
    assert.ok(parsed, 'found EXIF')
    const values = tagValues(parsed)
    assert.equal(values.get(0x010f), 'TestCam')
    assert.equal(values.get(0x0110), 'X100')
    assert.equal(values.get(0x8298), 'Jo Photographer')
    assert.equal(values.get(0x9003), '2026:05:01 10:00:00')
    assert.equal(values.get(0xa434), 'Lens 23mm')
    assert.ok(parsed.gps.length > 0, 'GPS read so the "all" mode can keep it')
    // Never kept, whatever the mode.
    assert.equal(values.has(0x0112), false, 'orientation is baked into the pixels')
    assert.equal(values.has(0xa431), false, 'serial number')
    assert.equal(values.has(0xa430), false, 'owner name')
  })
}

/** A RAF header pointing at an embedded JPEG, the way Fujifilm files carry their EXIF. */
function rafWith(jpeg) {
  const header = Buffer.alloc(100)
  header.write('FUJIFILMCCD-RAW 0201FF383501', 0, 'latin1')
  header.writeUInt32BE(header.length, 84)
  header.writeUInt32BE(jpeg.length, 88)
  return new Uint8Array(Buffer.concat([header, jpeg]))
}

test('reads camera fields from a CR3 original', () => {
  const cmt1 = asciiTiff({ 0x010f: 'Canon', 0x0110: 'Canon EOS R6', 0x0112: 'x' })
  const cmt2 = asciiTiff({ 0x9003: '2026:05:01 10:00:00', 0xa434: 'RF24-105mm F4 L IS USM', 0xa431: 'SN' })
  const cmt4 = asciiTiff({ 0x0001: 'N' })
  const file = Buffer.concat([
    box('ftyp', Buffer.from('crx \0\0\0\x01crx isom', 'latin1')),
    box('moov', box('uuid', Buffer.concat([Buffer.alloc(16), box('CMT1', cmt1), box('CMT2', cmt2), box('CMT4', cmt4)]))),
  ])
  const parsed = parseSourceExif(new Uint8Array(file))
  const values = tagValues(parsed)
  assert.equal(values.get(0x0110), 'Canon EOS R6')
  assert.equal(values.get(0xa434), 'RF24-105mm F4 L IS USM')
  assert.equal(values.has(0x0112), false)
  assert.equal(values.has(0xa431), false)
  assert.equal(parsed.gps.length, 1)
})

test('noLocation drops GPS, all keeps it, none writes nothing', async () => {
  const parsed = parseSourceExif(await original('jpeg'))
  const noLocation = parseSourceExif(embedExif(await bare('jpeg'), buildExportExif(parsed, 'noLocation')))
  assert.equal(noLocation.gps.length, 0)
  assert.equal(tagValues(noLocation).get(0x010f), 'TestCam')
  assert.ok(text(buildExportExif(parsed, 'noLocation')).includes('Lightframes\0'), 'Software names the editor')
  assert.equal(text(buildExportExif(parsed, 'noLocation')).includes('Camera FW'), false)

  const all = parseSourceExif(embedExif(await bare('jpeg'), buildExportExif(parsed, 'all')))
  assert.deepEqual(
    all.gps.map((e) => e.tag).sort(),
    parsed.gps.map((e) => e.tag).concat(parsed.gps.some((e) => e.tag === 0) ? [] : [0]).sort(),
  )

  assert.equal(buildExportExif(parsed, 'none'), null)
})

test('an original without camera data adds nothing', async () => {
  assert.equal(buildExportExif(parseSourceExif(await bare('png')), 'all'), null)
})

for (const [format, options] of [
  ['jpeg', { quality: 90 }],
  ['png', {}],
  ['webp', { quality: 90 }],
  ['webp', { lossless: true }],
]) {
  test(`writes EXIF into a ${format}${options.lossless ? ' (lossless)' : ''} export that decoders still open`, async () => {
    const tiff = buildExportExif(parseSourceExif(await original('jpeg')), 'all')
    const out = embedExif(await bare(format, options), tiff)
    assert.ok(out, 'embedded')
    const meta = await sharp(out).metadata()
    assert.equal(meta.width, 64)
    assert.equal(meta.height, 48)
    assert.ok(meta.exif, 'libvips sees the EXIF block')
    assert.equal(meta.orientation, undefined)
    // Decodes all the way through, not just the header.
    const { info } = await sharp(out).raw().toBuffer({ resolveWithObject: true })
    assert.equal(info.width, 64)
    // And reads back with the same fields.
    const back = tagValues(parseSourceExif(out))
    assert.equal(back.get(0xa434), 'Lens 23mm')
  })
}

test('withSourceMetadata leaves the export alone when it cannot help', async () => {
  const output = new Blob([await bare('jpeg')], { type: 'image/jpeg' })
  assert.equal(await withSourceMetadata(output, new Blob([await original('jpeg')]), 'none'), output)
  assert.equal(await withSourceMetadata(output, new Blob([Uint8Array.of(1, 2, 3)]), 'all'), output)
  const tagged = await withSourceMetadata(output, new Blob([await original('jpeg')]), 'noLocation')
  assert.notEqual(tagged, output)
  assert.equal(tagged.type, 'image/jpeg')
})
