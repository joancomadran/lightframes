/**
 * The logo file stays in this browser: IndexedDB for the image, localStorage
 * for position, size, opacity and margin. Nothing is uploaded.
 */
import {
  DEFAULT_LOGO_WATERMARK,
  LOGO_POSITIONS,
  type LogoPosition,
  type LogoWatermark,
} from './logoWatermark'

const DB_NAME = 'lightframes-brand'
const STORE = 'logo'
const KEY = 'current'
const SETTINGS_KEY = 'lightframes-logo-watermark'
const MAX_BYTES = 2_000_000

export type StoredLogo = {
  blob: Blob
  name: string
  type: string
}

type Listener = () => void
const listeners = new Set<Listener>()
let cachedLogo: StoredLogo | null | undefined
let cachedBitmap: ImageBitmap | HTMLImageElement | null = null
let cachedUrl: string | null = null

function notify() {
  for (const listener of listeners) listener()
}

export function subscribeLogo(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function readSettings(): LogoWatermark {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_LOGO_WATERMARK }
    const parsed = JSON.parse(raw) as Partial<LogoWatermark>
    const position = LOGO_POSITIONS.includes(parsed.position as LogoPosition)
      ? (parsed.position as LogoPosition)
      : DEFAULT_LOGO_WATERMARK.position
    return {
      enabled: Boolean(parsed.enabled),
      position,
      size: clamp(parsed.size, 0.06, 0.45, DEFAULT_LOGO_WATERMARK.size),
      opacity: clamp(parsed.opacity, 0.1, 1, DEFAULT_LOGO_WATERMARK.opacity),
      margin: clamp(parsed.margin, 0, 0.2, DEFAULT_LOGO_WATERMARK.margin),
    }
  } catch {
    return { ...DEFAULT_LOGO_WATERMARK }
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

export function loadLogoSettings(): LogoWatermark {
  return readSettings()
}

export function saveLogoSettings(next: LogoWatermark): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
  notify()
}

export async function loadStoredLogo(): Promise<StoredLogo | null> {
  if (cachedLogo !== undefined) return cachedLogo
  try {
    const db = await openDb()
    const stored = await new Promise<StoredLogo | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).get(KEY)
      req.onsuccess = () => resolve((req.result as StoredLogo | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
    db.close()
    cachedLogo = stored
    return stored
  } catch {
    cachedLogo = null
    return null
  }
}

async function bitmapFromBlob(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob)
    } catch {
      // SVG without raster support falls through to an image element.
    }
  }
  const url = URL.createObjectURL(blob)
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function logoImage(): Promise<{ image: CanvasImageSource; width: number; height: number } | null> {
  const stored = await loadStoredLogo()
  if (!stored) return null
  if (!cachedBitmap) cachedBitmap = await bitmapFromBlob(stored.blob)
  const image = cachedBitmap
  const width = 'naturalWidth' in image ? image.naturalWidth || image.width : image.width
  const height = 'naturalHeight' in image ? image.naturalHeight || image.height : image.height
  return { image, width, height }
}

export function logoPreviewUrl(): string | null {
  return cachedUrl
}

export async function saveLogoFile(file: File): Promise<StoredLogo> {
  const type = file.type || (file.name.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : '')
  if (type !== 'image/png' && type !== 'image/svg+xml') {
    throw new Error('png-or-svg')
  }
  if (file.size > MAX_BYTES) throw new Error('too-large')
  const stored: StoredLogo = { blob: file, name: file.name, type }
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(stored, KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
  if (cachedUrl) URL.revokeObjectURL(cachedUrl)
  cachedUrl = URL.createObjectURL(file)
  cachedLogo = stored
  cachedBitmap = null
  notify()
  return stored
}

export async function clearLogoFile(): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Nothing stored.
  }
  if (cachedUrl) URL.revokeObjectURL(cachedUrl)
  cachedUrl = null
  cachedLogo = null
  cachedBitmap = null
  notify()
}

export async function ensureLogoPreviewUrl(): Promise<string | null> {
  const stored = await loadStoredLogo()
  if (!stored) return null
  if (!cachedUrl) cachedUrl = URL.createObjectURL(stored.blob)
  return cachedUrl
}
