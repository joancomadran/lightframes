/**
 * Camera metadata on export.
 *
 * The canvas encoders write pixels only, so an export used to lose the
 * camera, lens, exposure, capture date and copyright of the original. This
 * reads the original's EXIF, keeps a short list of fields, and writes a fresh
 * EXIF block into the exported JPEG, PNG or WebP.
 *
 * Fields are picked one by one instead of copying the original block: the
 * pixels have been rotated, cropped and resized, so orientation, dimensions
 * and the embedded thumbnail would be wrong. Maker notes, serial numbers,
 * the owner name and the unique image id are never copied. GPS is copied only
 * when the export asks for all metadata.
 *
 * Sources: JPEG, TIFF-based RAW (DNG, ARW, NEF, NRW, CR2, ORF, PEF, SRW, RW2),
 * RAF, CR3, HEIC / HEIF, PNG and WebP.
 */
import type { ExportMetadata } from '../types/edits'
import { crc32 } from './zip'

type Bytes = Uint8Array<ArrayBuffer>

/** One IFD entry. `value` is always big-endian, the order this module writes. */
type Entry = { tag: number; type: number; count: number; value: Uint8Array }

export type SourceExif = {
  ifd0: Entry[]
  exif: Entry[]
  gps: Entry[]
}

/** Bytes per value, by TIFF field type (1 BYTE … 12 DOUBLE). */
const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8]
/** Size of the unit whose bytes swap with the byte order (a RATIONAL is two LONGs). */
const SWAP_UNIT = [0, 1, 1, 2, 4, 4, 1, 1, 2, 4, 4, 4, 8]

const TAG_EXIF_IFD = 0x8769
const TAG_GPS_IFD = 0x8825
const TAG_SOFTWARE = 0x0131
const TAG_EXIF_VERSION = 0x9000
const TAG_COLOR_SPACE = 0xa001
const TAG_GPS_VERSION = 0x0000

const IFD0_KEEP = new Set([
  0x010e, // ImageDescription
  0x010f, // Make
  0x0110, // Model
  0x0132, // DateTime
  0x013b, // Artist
  0x8298, // Copyright
])

const EXIF_KEEP = new Set([
  0x829a, // ExposureTime
  0x829d, // FNumber
  0x8822, // ExposureProgram
  0x8827, // ISO
  0x8830, // SensitivityType
  0x8832, // RecommendedExposureIndex
  0x9000, // ExifVersion
  0x9003, // DateTimeOriginal
  0x9004, // DateTimeDigitized
  0x9010, // OffsetTime
  0x9011, // OffsetTimeOriginal
  0x9012, // OffsetTimeDigitized
  0x9201, // ShutterSpeedValue
  0x9202, // ApertureValue
  0x9203, // BrightnessValue
  0x9204, // ExposureBiasValue
  0x9205, // MaxApertureValue
  0x9206, // SubjectDistance
  0x9207, // MeteringMode
  0x9208, // LightSource
  0x9209, // Flash
  0x920a, // FocalLength
  0x9290, // SubSecTime
  0x9291, // SubSecTimeOriginal
  0x9292, // SubSecTimeDigitized
  0xa402, // ExposureMode
  0xa403, // WhiteBalance
  0xa404, // DigitalZoomRatio
  0xa405, // FocalLengthIn35mmFilm
  0xa406, // SceneCaptureType
  0xa432, // LensSpecification
  0xa433, // LensMake
  0xa434, // LensModel
])

/** Every GPS tag defined by EXIF 2.3 (0x00–0x1F). */
const isGpsTag = (tag: number) => tag <= 0x1f

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))

function indexOf(bytes: Uint8Array, pattern: Uint8Array, from = 0): number {
  const first = pattern[0]!
  const last = bytes.length - pattern.length
  for (let i = bytes.indexOf(first, from); i !== -1 && i <= last; i = bytes.indexOf(first, i + 1)) {
    let j = 1
    while (j < pattern.length && bytes[i + j] === pattern[j]) j++
    if (j === pattern.length) return i
  }
  return -1
}

function startsWith(bytes: Uint8Array, at: number, text: string): boolean {
  if (at + text.length > bytes.length) return false
  for (let i = 0; i < text.length; i++) if (bytes[at + i] !== text.charCodeAt(i)) return false
  return true
}

// ——— Reading ——————————————————————————————————————————————————————————————

type Tiff = { bytes: Uint8Array; view: DataView; little: boolean }

/** A TIFF header at `start`, or null. Accepts the RW2 and ORF variants of the magic number. */
function openTiff(bytes: Uint8Array, start: number): { tiff: Tiff; ifd0: number } | null {
  if (start < 0 || start + 8 > bytes.length) return null
  const sub = bytes.subarray(start)
  const view = new DataView(sub.buffer, sub.byteOffset, sub.byteLength)
  const order = view.getUint16(0)
  if (order !== 0x4949 && order !== 0x4d4d) return null
  const little = order === 0x4949
  const magic = view.getUint16(2, little)
  if (magic !== 42 && magic !== 0x55 && magic !== 0x4f52 && magic !== 0x5352) return null
  const ifd0 = view.getUint32(4, little)
  if (ifd0 < 8 || ifd0 + 2 > sub.length) return null
  return { tiff: { bytes: sub, view, little }, ifd0 }
}

function readIfd({ bytes, view, little }: Tiff, offset: number): Map<number, Entry> {
  const entries = new Map<number, Entry>()
  if (offset < 8 || offset + 2 > bytes.length) return entries
  const n = view.getUint16(offset, little)
  if (n > 1000 || offset + 2 + n * 12 > bytes.length) return entries
  for (let i = 0; i < n; i++) {
    const p = offset + 2 + i * 12
    const tag = view.getUint16(p, little)
    const type = view.getUint16(p + 2, little)
    const count = view.getUint32(p + 4, little)
    const size = TYPE_SIZE[type]
    if (!size || count === 0 || count > 65535) continue
    const length = size * count
    const at = length <= 4 ? p + 8 : view.getUint32(p + 8, little)
    if (at + length > bytes.length) continue
    const value = bytes.slice(at, at + length)
    const unit = SWAP_UNIT[type]!
    if (little && unit > 1) for (let k = 0; k < length; k += unit) value.subarray(k, k + unit).reverse()
    entries.set(tag, { tag, type, count, value })
  }
  return entries
}

function pointer(entry: Entry | undefined): number {
  if (!entry || (entry.type !== 4 && entry.type !== 13) || entry.value.length < 4) return 0
  return new DataView(entry.value.buffer, entry.value.byteOffset, 4).getUint32(0)
}

function pick(entries: Map<number, Entry>, keep: (tag: number) => boolean): Entry[] {
  return [...entries.values()].filter((e) => keep(e.tag))
}

function fromTiff(bytes: Uint8Array, start: number): SourceExif | null {
  const opened = openTiff(bytes, start)
  if (!opened) return null
  const ifd0 = readIfd(opened.tiff, opened.ifd0)
  if (ifd0.size === 0) return null
  const exif = readIfd(opened.tiff, pointer(ifd0.get(TAG_EXIF_IFD)))
  const gps = readIfd(opened.tiff, pointer(ifd0.get(TAG_GPS_IFD)))
  return {
    ifd0: pick(ifd0, (t) => IFD0_KEEP.has(t)),
    exif: pick(exif, (t) => EXIF_KEEP.has(t)),
    gps: pick(gps, isGpsTag),
  }
}

/** First IFD of the TIFF that follows a CR3 CMTn box type, or an empty map. */
function cr3Box(bytes: Uint8Array, type: string): Map<number, Entry> {
  const at = indexOf(bytes, ascii(type))
  const opened = at === -1 ? null : openTiff(bytes, at + 4)
  return opened ? readIfd(opened.tiff, opened.ifd0) : new Map()
}

function fromJpeg(bytes: Uint8Array): SourceExif | null {
  let i = 2
  while (i + 4 <= bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1]!
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2
      continue
    }
    if (marker === 0xda || marker === 0xd9) break
    const length = (bytes[i + 2]! << 8) | bytes[i + 3]!
    if (marker === 0xe1 && startsWith(bytes, i + 4, 'Exif\0\0')) return fromTiff(bytes, i + 10)
    i += 2 + length
  }
  return null
}

function fromIsoBmff(bytes: Uint8Array): SourceExif | null {
  // CR3 keeps IFD0, the Exif IFD and the GPS IFD as three separate TIFFs.
  if (indexOf(bytes, ascii('CMT1')) !== -1) {
    const ifd0 = cr3Box(bytes, 'CMT1')
    if (ifd0.size === 0) return null
    return {
      ifd0: pick(ifd0, (t) => IFD0_KEEP.has(t)),
      exif: pick(cr3Box(bytes, 'CMT2'), (t) => EXIF_KEEP.has(t)),
      gps: pick(cr3Box(bytes, 'CMT4'), isGpsTag),
    }
  }
  // HEIC / HEIF: the Exif item is "Exif\0\0" and a TIFF, wherever iloc puts it.
  const marker = ascii('Exif\0\0')
  for (let at = indexOf(bytes, marker); at !== -1; at = indexOf(bytes, marker, at + 1)) {
    const found = fromTiff(bytes, at + 6)
    if (found) return found
  }
  return null
}

function fromPng(bytes: Uint8Array): SourceExif | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let i = 8; i + 8 <= bytes.length; ) {
    const length = view.getUint32(i)
    if (startsWith(bytes, i + 4, 'eXIf')) return fromTiff(bytes.subarray(i + 8, i + 8 + length), 0)
    if (startsWith(bytes, i + 4, 'IDAT')) break
    i += 12 + length
  }
  return null
}

function fromWebp(bytes: Uint8Array): SourceExif | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let i = 12; i + 8 <= bytes.length; ) {
    const length = view.getUint32(i + 4, true)
    if (startsWith(bytes, i, 'EXIF')) {
      const data = bytes.subarray(i + 8, i + 8 + length)
      return fromTiff(data, startsWith(data, 0, 'Exif\0\0') ? 6 : 0)
    }
    i += 8 + length + (length & 1)
  }
  return null
}

/** The keepable EXIF fields of an image or RAW file, or null when it has none. */
export function parseSourceExif(bytes: Uint8Array): SourceExif | null {
  try {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return fromJpeg(bytes)
    if (startsWith(bytes, 0, 'FUJIFILMCCD-RAW')) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const offset = view.getUint32(84)
      const length = view.getUint32(88)
      return fromJpeg(bytes.subarray(offset, offset + length))
    }
    if (startsWith(bytes, 0, '\x89PNG')) return fromPng(bytes)
    if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) return fromWebp(bytes)
    if (startsWith(bytes, 4, 'ftyp')) return fromIsoBmff(bytes)
    return fromTiff(bytes, 0)
  } catch {
    return null
  }
}

/** JPEG EXIF sits in the first APP segments: no need to read a whole file for it. */
const JPEG_HEAD = 256 * 1024

export async function readSourceExif(file: Blob): Promise<SourceExif | null> {
  try {
    const head = new Uint8Array(await file.slice(0, JPEG_HEAD).arrayBuffer())
    if (head[0] === 0xff && head[1] === 0xd8) return parseSourceExif(head)
    return parseSourceExif(new Uint8Array(await file.arrayBuffer()))
  } catch {
    return null
  }
}

// ——— Writing ——————————————————————————————————————————————————————————————

function entry(tag: number, type: number, value: Uint8Array): Entry {
  return { tag, type, count: value.length / TYPE_SIZE[type]!, value }
}

function shortValue(n: number): Uint8Array {
  return Uint8Array.of(n >> 8, n & 0xff)
}

function longValue(n: number): Uint8Array {
  return Uint8Array.of(n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
}

function dataSize(entries: Entry[]): number {
  return entries.reduce((sum, e) => (e.value.length > 4 ? sum + e.value.length + (e.value.length & 1) : sum), 0)
}

function ifdSize(entries: Entry[]): number {
  return 2 + entries.length * 12 + 4 + dataSize(entries)
}

function writeIfd(out: Bytes, at: number, entries: Entry[]): void {
  const view = new DataView(out.buffer)
  const sorted = [...entries].sort((a, b) => a.tag - b.tag)
  view.setUint16(at, sorted.length)
  let data = at + 2 + sorted.length * 12 + 4
  sorted.forEach((e, i) => {
    const p = at + 2 + i * 12
    view.setUint16(p, e.tag)
    view.setUint16(p + 2, e.type)
    view.setUint32(p + 4, e.count)
    if (e.value.length <= 4) {
      out.set(e.value, p + 8)
    } else {
      view.setUint32(p + 8, data)
      out.set(e.value, data)
      data += e.value.length + (e.value.length & 1)
    }
  })
  view.setUint32(at + 2 + sorted.length * 12, 0)
}

/**
 * A big-endian TIFF block holding the fields `mode` keeps, or null when there
 * is nothing to write (metadata off, or an original without camera data).
 */
export function buildExportExif(source: SourceExif | null, mode: ExportMetadata): Bytes | null {
  if (!source || mode === 'none') return null
  const gps = mode === 'all' ? [...source.gps] : []
  if (source.ifd0.length === 0 && source.exif.length === 0 && gps.length === 0) return null

  const exif = source.exif.filter((e) => e.tag !== TAG_COLOR_SPACE)
  // The canvas encodes sRGB.
  exif.push(entry(TAG_COLOR_SPACE, 3, shortValue(1)))
  if (!exif.some((e) => e.tag === TAG_EXIF_VERSION)) exif.push(entry(TAG_EXIF_VERSION, 7, ascii('0232')))
  if (gps.length > 0 && !gps.some((e) => e.tag === TAG_GPS_VERSION)) {
    gps.push(entry(TAG_GPS_VERSION, 1, Uint8Array.of(2, 3, 0, 0)))
  }

  const ifd0 = source.ifd0.filter((e) => e.tag !== TAG_SOFTWARE)
  ifd0.push(entry(TAG_SOFTWARE, 2, ascii('Lightframes\0')))
  // Pointer values are filled in once the offsets are known; their size is fixed.
  ifd0.push(entry(TAG_EXIF_IFD, 4, longValue(0)))
  if (gps.length > 0) ifd0.push(entry(TAG_GPS_IFD, 4, longValue(0)))

  const ifd0At = 8
  const exifAt = ifd0At + ifdSize(ifd0)
  const gpsAt = exifAt + ifdSize(exif)
  const total = gpsAt + (gps.length > 0 ? ifdSize(gps) : 0)
  for (const e of ifd0) {
    if (e.tag === TAG_EXIF_IFD) e.value = longValue(exifAt)
    if (e.tag === TAG_GPS_IFD) e.value = longValue(gpsAt)
  }

  const out = new Uint8Array(total)
  out.set(ascii('MM\0*'), 0)
  new DataView(out.buffer).setUint32(4, ifd0At)
  writeIfd(out, ifd0At, ifd0)
  writeIfd(out, exifAt, exif)
  if (gps.length > 0) writeIfd(out, gpsAt, gps)
  return out
}

// ——— Embedding ————————————————————————————————————————————————————————————

function concat(parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

function embedJpeg(bytes: Bytes, tiff: Uint8Array): Bytes | null {
  const length = 2 + 6 + tiff.length
  if (length > 0xffff) return null
  // EXIF goes right after SOI, or after the JFIF APP0 the encoder writes there.
  let at = 2
  if (bytes[2] === 0xff && bytes[3] === 0xe0) at = 4 + ((bytes[4]! << 8) | bytes[5]!)
  const app1 = concat([Uint8Array.of(0xff, 0xe1, length >> 8, length & 0xff), ascii('Exif\0\0'), tiff])
  return concat([bytes.subarray(0, at), app1, bytes.subarray(at)])
}

function embedPng(bytes: Bytes, tiff: Uint8Array): Bytes | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let i = 8; i + 8 <= bytes.length; ) {
    if (startsWith(bytes, i + 4, 'IDAT')) {
      const body = concat([ascii('eXIf'), tiff])
      const chunk = concat([longValue(tiff.length), body, longValue(crc32(body))])
      return concat([bytes.subarray(0, i), chunk, bytes.subarray(i)])
    }
    i += 12 + view.getUint32(i)
  }
  return null
}

function riffChunk(type: string, data: Uint8Array): Bytes {
  const header = new Uint8Array(8)
  header.set(ascii(type), 0)
  new DataView(header.buffer).setUint32(4, data.length, true)
  return concat(data.length & 1 ? [header, data, Uint8Array.of(0)] : [header, data])
}

/** Canvas size and alpha of a simple (VP8 / VP8L) WebP, read from its bitstream header. */
function simpleWebpInfo(bytes: Uint8Array): { width: number; height: number; alpha: boolean } | null {
  const data = bytes.subarray(20)
  if (startsWith(bytes, 12, 'VP8 ')) {
    if (data[3] !== 0x9d || data[4] !== 0x01 || data[5] !== 0x2a) return null
    return {
      width: ((data[7]! << 8) | data[6]!) & 0x3fff,
      height: ((data[9]! << 8) | data[8]!) & 0x3fff,
      alpha: false,
    }
  }
  if (startsWith(bytes, 12, 'VP8L')) {
    if (data[0] !== 0x2f) return null
    const bits = data[1]! | (data[2]! << 8) | (data[3]! << 16) | (data[4]! << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, alpha: ((bits >>> 28) & 1) === 1 }
  }
  return null
}

function embedWebp(bytes: Bytes, tiff: Uint8Array): Bytes | null {
  const exifChunk = riffChunk('EXIF', tiff)
  let out: Bytes
  if (startsWith(bytes, 12, 'VP8X')) {
    out = concat([bytes, exifChunk])
    out[20] = out[20]! | 0x08
  } else {
    const info = simpleWebpInfo(bytes)
    if (!info) return null
    const vp8x = new Uint8Array(10)
    vp8x[0] = 0x08 | (info.alpha ? 0x10 : 0)
    const w = info.width - 1
    const h = info.height - 1
    vp8x.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 4)
    out = concat([bytes.subarray(0, 12), riffChunk('VP8X', vp8x), bytes.subarray(12), exifChunk])
  }
  new DataView(out.buffer).setUint32(4, out.length - 8, true)
  return out
}

/** `bytes` with the EXIF block inserted, or null when the format or layout is not one this writes into. */
export function embedExif(bytes: Bytes, tiff: Uint8Array): Bytes | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return embedJpeg(bytes, tiff)
  if (startsWith(bytes, 0, '\x89PNG')) return embedPng(bytes, tiff)
  if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) return embedWebp(bytes, tiff)
  return null
}

/**
 * The exported image with the original's camera metadata, as `mode` asks.
 * Anything unexpected leaves the export as it was: metadata never fails an export.
 */
export async function withSourceMetadata(output: Blob, original: Blob, mode: ExportMetadata): Promise<Blob> {
  if (mode === 'none') return output
  try {
    const tiff = buildExportExif(await readSourceExif(original), mode)
    if (!tiff) return output
    const embedded = embedExif(new Uint8Array(await output.arrayBuffer()), tiff)
    return embedded ? new Blob([embedded], { type: output.type }) : output
  } catch {
    return output
  }
}
