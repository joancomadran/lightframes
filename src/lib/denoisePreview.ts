import { loadExportSource } from '../hooks/useEditorSession'
import { DEFAULT_EXPORT_OPTIONS, type EditParams, type PhotoSession } from '../types/edits'
import { denoiseRgba } from './denoise'
import { DEFAULT_DENOISE_STRENGTH, FREE_DENOISE_EDGE } from './pro'
import { exportEditedImage } from './renderPipeline'

/*
 * The noise reduction preview, shared by the Detail panel (which starts it and sets the strength)
 * and the canvas (which shows it over the photo, where the crop came from, and moves it).
 * It lives here, not in the panel, so moving the square works with any panel open.
 */

/** Side of the square the preview denoises: a few tiles, quick even on the CPU. */
export const PREVIEW_CROP = 384

/** Where a crop sits in the photo rendered at FREE_DENOISE_EDGE (same framing as the canvas, other scale). */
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
  /** The spot being denoised, shown as an empty square until its result arrives. */
  pending: DenoiseSpot | null
  busy: boolean
  failed: boolean
  showAfter: boolean
  /** 0–1, as the export would mix it. */
  strength: number
}

let state: DenoisePreviewState = {
  preview: null,
  pending: null,
  busy: false,
  failed: false,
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
  set({ preview: null, pending: null, busy: false, failed: false })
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
 * The photo rendered with its edits at the free export size, kept for the last photo and edits:
 * moving the square only cuts and denoises a new crop. Kept as PNG, not pixels, to spare memory.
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
      maxEdge: FREE_DENOISE_EDGE,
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

function spotAt(photo: PhotoSession, frameWidth: number, frameHeight: number, center?: { x: number; y: number }): DenoiseSpot {
  const width = Math.min(PREVIEW_CROP, frameWidth)
  const height = Math.min(PREVIEW_CROP, frameHeight)
  const cx = center?.x ?? frameWidth / 2
  const cy = center?.y ?? frameHeight / 2
  return {
    photoId: photo.id,
    edits: photo.edits,
    frameWidth,
    frameHeight,
    x: Math.round(Math.min(frameWidth - width, Math.max(0, cx - width / 2))),
    y: Math.round(Math.min(frameHeight - height, Math.max(0, cy - height / 2))),
    width,
    height,
  }
}

/**
 * Denoise a square of the photo and show it on the canvas. `center` is in the rendered photo's
 * pixels (as DenoiseSpot); without it, the square is the middle of the photo. A newer call wins.
 */
export async function runDenoisePreview(photo: PhotoSession, center?: { x: number; y: number }): Promise<void> {
  const mine = ++run
  // Moving a preview on the same render: the square goes to its new spot at once.
  const last = state.preview
  const now = center && last && last.photoId === photo.id && last.edits === photo.edits
  set({ busy: true, failed: false, ...(now ? { pending: spotAt(photo, last.frameWidth, last.frameHeight, center) } : {}) })
  try {
    const blob = await renderFrame(photo)
    if (mine !== run) return
    const bitmap = await createImageBitmap(blob)
    const spot = spotAt(photo, bitmap.width, bitmap.height, center)
    const { x, y, width, height } = spot
    set({ pending: spot })
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Could not read the photo')
    ctx.drawImage(bitmap, -x, -y)
    bitmap.close()
    const before = ctx.getImageData(0, 0, width, height).data
    const after = await denoiseRgba(before, width, height)
    if (mine !== run) return
    set({ preview: { ...spot, before, after }, pending: null, busy: false, showAfter: true })
  } catch (error) {
    console.warn('AI noise reduction failed', error)
    if (mine === run) set({ pending: null, busy: false, failed: true })
  }
}
