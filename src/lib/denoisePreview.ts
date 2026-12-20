import type { EditParams } from '../types/edits'

/*
 * The noise reduction preview, shared by the Detail panel (which runs it and sets the strength)
 * and the canvas (which shows it over the photo, where the crop came from).
 */

export type DenoisePreview = {
  /** A preview belongs to one photo with one set of edits; any edit hides it until it is run again. */
  photoId: string
  edits: EditParams
  /** Size of the rendered photo the crop was cut from (same framing as the canvas, other scale). */
  frameWidth: number
  frameHeight: number
  /** The crop, in that render's pixels. */
  x: number
  y: number
  width: number
  height: number
  before: Uint8ClampedArray
  after: Uint8ClampedArray
}

export type DenoisePreviewState = {
  preview: DenoisePreview | null
  showAfter: boolean
  /** 0–1, as the export would mix it. */
  strength: number
}

let state: DenoisePreviewState = { preview: null, showAfter: true, strength: 1 }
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

export const setDenoisePreview = (preview: DenoisePreview | null) => set({ preview, showAfter: true })
export const setDenoiseShowAfter = (showAfter: boolean) => set({ showAfter })
export const setDenoisePreviewStrength = (strength: number) => {
  if (strength !== state.strength) set({ strength })
}

/** The preview, if it still matches this photo and these edits. */
export function currentDenoisePreview(
  s: DenoisePreviewState,
  photo: { id: string; edits: EditParams } | null | undefined,
): DenoisePreview | null {
  const p = s.preview
  return p && photo && p.photoId === photo.id && p.edits === photo.edits ? p : null
}
