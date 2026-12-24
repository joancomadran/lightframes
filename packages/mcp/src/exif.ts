import { parseSourceExif, type SourceExif } from '../../../src/lib/exifMeta.ts'

type Entry = SourceExif['ifd0'][number]

const IFD0_NAMES: Record<number, string> = {
  0x010e: 'ImageDescription',
  0x010f: 'Make',
  0x0110: 'Model',
  0x0132: 'DateTime',
  0x013b: 'Artist',
  0x8298: 'Copyright',
}

const EXIF_NAMES: Record<number, string> = {
  0x829a: 'ExposureTime',
  0x829d: 'FNumber',
  0x8822: 'ExposureProgram',
  0x8827: 'ISO',
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0x9201: 'ShutterSpeedValue',
  0x9202: 'ApertureValue',
  0x9204: 'ExposureBiasValue',
  0x9207: 'MeteringMode',
  0x9208: 'LightSource',
  0x9209: 'Flash',
  0x920a: 'FocalLength',
  0xa405: 'FocalLengthIn35mmFilm',
  0xa434: 'LensModel',
  0xa433: 'LensMake',
}

function readAscii(entry: Entry): string {
  return new TextDecoder('latin1').decode(entry.value).replace(/\0+$/g, '').trim()
}

function readShort(entry: Entry): number {
  return (entry.value[0]! << 8) | entry.value[1]!
}

function readLong(entry: Entry): number {
  return (
    ((entry.value[0]! << 24) | (entry.value[1]! << 16) | (entry.value[2]! << 8) | entry.value[3]!) >>> 0
  )
}

function readRational(entry: Entry): number | string {
  const num = readLong({ ...entry, value: entry.value.subarray(0, 4) })
  const den = readLong({ ...entry, value: entry.value.subarray(4, 8) })
  if (!den) return `${num}/0`
  if (entry.tag === 0x829a && num === 1) return `1/${den}`
  const value = num / den
  return Number.isInteger(value) ? value : Math.round(value * 1000) / 1000
}

function decodeEntry(entry: Entry): string | number | null {
  if (entry.type === 2) return readAscii(entry) || null
  if (entry.type === 3) return readShort(entry)
  if (entry.type === 4) return readLong(entry)
  if (entry.type === 5 || entry.type === 10) return readRational(entry)
  return null
}

/** Camera fields from the engine EXIF reader. GPS is never included. */
export function readExifWithoutGps(bytes: Uint8Array): Record<string, string | number> {
  const parsed = parseSourceExif(bytes)
  const out: Record<string, string | number> = {}
  if (!parsed) return out

  for (const entry of parsed.ifd0) {
    const name = IFD0_NAMES[entry.tag]
    const value = decodeEntry(entry)
    if (name && value !== null) out[name] = value
  }
  for (const entry of parsed.exif) {
    const name = EXIF_NAMES[entry.tag]
    const value = decodeEntry(entry)
    if (name && value !== null) out[name] = value
  }
  return out
}
