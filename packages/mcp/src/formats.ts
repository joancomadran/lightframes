import { extname } from 'node:path'

const JPEG_EXT = new Set(['.jpg', '.jpeg', '.jpe'])
const PNG_EXT = new Set(['.png'])
const WEBP_EXT = new Set(['.webp'])
const HEIC_EXT = new Set(['.heic', '.heif', '.hif'])
const RAW_EXT = new Set([
  '.arw',
  '.cr2',
  '.cr3',
  '.nef',
  '.nrw',
  '.dng',
  '.raf',
  '.orf',
  '.rw2',
  '.pef',
  '.srw',
])

export const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const

export type InputKind = 'jpeg' | 'png' | 'webp' | 'heic' | 'raw' | 'unknown'

export function kindFromPath(path: string): InputKind {
  const ext = extname(path).toLowerCase()
  if (JPEG_EXT.has(ext)) return 'jpeg'
  if (PNG_EXT.has(ext)) return 'png'
  if (WEBP_EXT.has(ext)) return 'webp'
  if (HEIC_EXT.has(ext)) return 'heic'
  if (RAW_EXT.has(ext)) return 'raw'
  return 'unknown'
}

export function kindFromBytes(bytes: Uint8Array): InputKind {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png'
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp'
  }
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!)
    if (brand === 'heic' || brand === 'heif' || brand === 'mif1' || brand === 'msf1' || brand === 'heix') {
      return 'heic'
    }
  }
  return 'unknown'
}

export function unsupportedReason(path: string, bytes?: Uint8Array): string | null {
  const fromPath = kindFromPath(path)
  const fromBytes = bytes ? kindFromBytes(bytes) : 'unknown'
  const kind = fromPath !== 'unknown' ? fromPath : fromBytes
  if (kind === 'jpeg' || kind === 'png' || kind === 'webp') return null
  if (kind === 'heic' || fromBytes === 'heic') {
    return `HEIC/HEIF is not supported yet (${path}). Lightframes MCP v1 opens JPEG, PNG and WebP.`
  }
  if (kind === 'raw') {
    return `RAW files are not supported yet (${path}). Lightframes MCP v1 opens JPEG, PNG and WebP.`
  }
  return `Unsupported image format (${path}). Lightframes MCP v1 opens JPEG, PNG and WebP.`
}

export function isSupportedImagePath(path: string): boolean {
  const kind = kindFromPath(path)
  return kind === 'jpeg' || kind === 'png' || kind === 'webp'
}
