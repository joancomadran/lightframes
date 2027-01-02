import type { ProUnlockSource } from './analytics'

/** Which locked feature the offer is explaining. */
export type OfferKind = 'denoise' | 'upscale4' | 'batch' | 'collage' | 'general'

export type OfferVisual = 'denoise' | 'upscale'

/** Map the unlock source onto the offer the dialog should show. */
export function offerKind(source: ProUnlockSource): OfferKind {
  if (source === 'denoiseExport' || source === 'size' || source === 'strength') return 'denoise'
  if (source === 'upscale4') return 'upscale4'
  if (source === 'upscaleBatch' || source === 'batch') return 'batch'
  if (source === 'collageLayout') return 'collage'
  return 'general'
}

/** Before/after pair that matches the locked feature. Collage and the panel use a photo sample. */
export function offerVisual(source: ProUnlockSource): OfferVisual {
  const kind = offerKind(source)
  return kind === 'denoise' ? 'denoise' : 'upscale'
}

/** Free path that stays available after someone closes the offer. */
export function offerFreePath(source: ProUnlockSource): 'denoise' | 'upscale2' | 'batch' | 'collage' | 'editor' {
  const kind = offerKind(source)
  if (kind === 'denoise') return 'denoise'
  if (kind === 'upscale4') return 'upscale2'
  if (kind === 'batch') return 'batch'
  if (kind === 'collage') return 'collage'
  return 'editor'
}
