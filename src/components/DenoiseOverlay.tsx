import { useEffect, useRef } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { mixDenoised } from '../lib/denoise'
import type { DenoisePreview, DenoiseSpot } from '../lib/denoisePreview'
import type { OverlayFrame } from './CropOverlay'
import { DenoiseMeter } from './DenoiseProgress'
import { useDenoiseProgress } from '../hooks/useDenoiseProgress'

export type DenoiseOverlayConfig = {
  /** The last result, if it still matches the photo and its edits. */
  preview: DenoisePreview | null
  /** The photo being denoised: shown with a progress label, in place of the preview. */
  pending: DenoiseSpot | null
  strength: number
}

/**
 * The noise reduction on the photo itself: the whole photo, denoised at preview size, drawn over it.
 * There is no Before / After of its own: holding the photo, or the bottom bar's split, compares it
 * (`clipLeft` leaves the split's Before side uncovered). The picture lets the pointer through, so
 * panning and zooming still reach the canvas.
 */
export function DenoiseOverlay({
  frame,
  config,
  clipLeft = 0,
}: {
  frame: OverlayFrame
  config: DenoiseOverlayConfig
  /** Fraction of the photo, from the left, to leave uncovered (the split view's Before side). */
  clipLeft?: number
}) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const { preview, pending, strength } = config
  const progress = useDenoiseProgress()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // At strength 0 the photo shows as it is: nothing to draw over it.
  const result = pending || strength <= 0 ? null : preview

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !result) return
    canvas.width = result.width
    canvas.height = result.height
    const pixels = mixDenoised(result.before, result.after, strength, new Uint8ClampedArray(result.before.length))
    canvas.getContext('2d')?.putImageData(new ImageData(pixels, result.width, result.height), 0, 0)
  }, [result, strength])

  if (!pending && !result) return null

  return (
    <div
      className="denoise-overlay"
      style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}
    >
      <div
        className={pending ? 'denoise-overlay__photo denoise-overlay__photo--working' : 'denoise-overlay__photo'}
        style={clipLeft > 0 ? { clipPath: `inset(0 0 0 ${clipLeft * 100}%)` } : undefined}
      >
        {result && (
          <canvas ref={canvasRef} className="denoise-overlay__canvas" role="img" aria-label={text.title} />
        )}
        {pending && (
          <div className="denoise-overlay__loader" role="status">
            <span className="denoise-overlay__spinner" aria-hidden="true" />
            <span className="denoise-overlay__label">{progress.label}</span>
            <DenoiseMeter fraction={progress.fraction} />
            {progress.note && <span className="denoise-overlay__note">{progress.note}</span>}
          </div>
        )}
      </div>
    </div>
  )
}
