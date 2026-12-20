import { loadExportSource } from '../hooks/useEditorSession'
import { DEFAULT_EXPORT_OPTIONS, type EditParams, type PhotoSession } from '../types/edits'
import { denoiseRgba, isDownloadError } from './denoise'
import { DEFAULT_DENOISE_STRENGTH } from './pro'
import { exportEditedImage } from './renderPipeline'

/*
 * The noise reduction preview, shared by the Detail panel (which starts it and sets the strength)
 * and the canvas (which shows it over the whole photo). The export denoises the whole photo too,
 * at its own size.
 */

/** Long edge the preview denoises the whole photo at: enough for the screen, quick enough on the CPU. */
export const PREVIEW_EDGE = 1024

/** The photo rendered at PREVIEW_EDGE (same framing as the canvas, other scale). The spot is all of it. */
export type DenoiseSpot = {
  /** A spot belongs to one photo with one set of edits; any edit hides it until it is run again. */
  photoId: string
  edits: EditParams
  frameWidth: number
  frameHeight: number
  x: number
  y: number
  width: number
  height: number
}

export type DenoisePreview = DenoiseSpot & {
  before: Uint8ClampedArray
  after: Uint8ClampedArray
}

export type DenoisePreviewState = {
  preview: DenoisePreview | null
  /** The photo being denoised, shown with a progress label until its result arrives. */
  pending: DenoiseSpot | null
  busy: boolean
  /** Why the last run failed: the model download, or running it on this device. */
  failed: 'download' | 'device' | null
  showAfter: boolean
  /** 0–1, as the export would mix it. */
  strength: number
}

let state: DenoisePreviewState = {
  preview: null,
  pending: null,
  busy: false,
  failed: null,
  showAfter: true,
  strength: DEFAULT_DENOISE_STRENGTH,
}
const listeners = new Set<() => void>()

function set(next: Partial<DenoisePreviewState>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

export function subscribeDenoisePreview(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getDenoisePreview = (): DenoisePreviewState => state

export const hideDenoisePreview = () => {
  run += 1
  set({ preview: null, pending: null, busy: false, failed: null })
}
export const setDenoiseShowAfter = (showAfter: boolean) => set({ showAfter })
export const setDenoisePreviewStrength = (strength: number) => {
  if (strength !== state.strength) set({ strength })
}

const matches = (spot: DenoiseSpot | null, photo: { id: string; edits: EditParams } | null | undefined) =>
  Boolean(spot && photo && spot.photoId === photo.id && spot.edits === photo.edits)

/** The preview, if it still matches this photo and these edits. */
export function currentDenoisePreview(
  s: DenoisePreviewState,
  photo: { id: string; edits: EditParams } | null | undefined,
): DenoisePreview | null {
  return matches(s.preview, photo) ? s.preview : null
}

/** The spot being denoised for this photo and these edits, if any. */
export function currentDenoisePending(
  s: DenoisePreviewState,
  photo: { id: string; edits: EditParams } | null | undefined,
): DenoiseSpot | null {
  return matches(s.pending, photo) ? s.pending : null
}

/**
 * The photo rendered with its edits at the preview size, kept for the last photo and edits so
 * "Preview again" skips the render. Kept as PNG, not pixels, to spare memory.
 */
let rendered: { photoId: string; edits: EditParams; blob: Blob } | null = null

async function renderFrame(photo: PhotoSession): Promise<Blob> {
  if (rendered && rendered.photoId === photo.id && rendered.edits === photo.edits) return rendered.blob
  rendered = null
  const source = await loadExportSource(photo)
  const { blob } = await exportEditedImage(
    source,
    photo.edits,
    {
      ...DEFAULT_EXPORT_OPTIONS,
      format: 'png',
      maxEdge: PREVIEW_EDGE,
      frame: null,
      upscale: 1,
      denoise: 0,
      watermark: { ...DEFAULT_EXPORT_OPTIONS.watermark, enabled: false },
    },
    photo.name,
  )
  rendered = { photoId: photo.id, edits: photo.edits, blob }
  return blob
}

let run = 0

function wholePhoto(photo: PhotoSession, frameWidth: number, frameHeight: number): DenoiseSpot {
  return { photoId: photo.id, edits: photo.edits, frameWidth, frameHeight, x: 0, y: 0, width: frameWidth, height: frameHeight }
}

/** Denoise the whole photo, with its edits, at PREVIEW_EDGE, and show it on the canvas. A newer call wins. */
export async function runDenoisePreview(photo: PhotoSession): Promise<void> {
  const mine = ++run
  set({ busy: true, failed: null })
  try {
    const blob = await renderFrame(photo)
    if (mine !== run) return
    const bitmap = await createImageBitmap(blob)
    const spot = wholePhoto(photo, bitmap.width, bitmap.height)
    const { width, height } = spot
    set({ pending: spot })
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Could not read the photo')
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const before = ctx.getImageData(0, 0, width, height).data
    const after = await denoiseRgba(before, width, height)
    if (mine !== run) return
    set({ preview: { ...spot, before, after }, pending: null, busy: false, showAfter: true })
  } catch (error) {
    console.warn('AI noise reduction failed', error)
    if (mine === run) set({ pending: null, busy: false, failed: isDownloadError(error) ? 'download' : 'device' })
  }
}
