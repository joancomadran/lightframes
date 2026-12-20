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
  showAfter: boolean
  strength: number
  onShowAfter: (after: boolean) => void
  onClose: () => void
}

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

/**
 * The noise reduction preview on the photo itself: the whole photo, denoised at preview size, drawn
 * over it. Before / After switches between the two. The picture lets the pointer through, so
 * panning and zooming still reach the canvas; only the bar takes clicks.
 */
export function DenoiseOverlay({ frame, config }: { frame: OverlayFrame; config: DenoiseOverlayConfig }) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const { preview, pending, showAfter, strength } = config
  const progress = useDenoiseProgress()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const result = pending ? null : preview

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !result) return
    canvas.width = result.width
    canvas.height = result.height
    const pixels: Uint8ClampedArray<ArrayBuffer> = showAfter
      ? mixDenoised(result.before, result.after, strength, new Uint8ClampedArray(result.before.length))
      : new Uint8ClampedArray(result.before)
    canvas.getContext('2d')?.putImageData(new ImageData(pixels, result.width, result.height), 0, 0)
  }, [result, showAfter, strength])

  if (!pending && !preview) return null

  return (
    <div
      className="denoise-overlay"
      style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}
    >
      <div className={pending ? 'denoise-overlay__photo denoise-overlay__photo--working' : 'denoise-overlay__photo'}>
        {result && (
          <canvas
            ref={canvasRef}
            className="denoise-overlay__canvas"
            role="img"
            aria-label={`${text.title}: ${showAfter ? text.after : text.before}`}
          />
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
      <div className="denoise-overlay__bar" onPointerDown={stop} onClick={stop} onDoubleClick={stop}>
        {result && (
          <span className="segmented segmented--compact" role="group" aria-label={text.title}>
            {([false, true] as const).map((after) => (
              <button
                key={String(after)}
                type="button"
                className={showAfter === after ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                aria-pressed={showAfter === after}
                onClick={() => config.onShowAfter(after)}
              >
                {after ? text.after : text.before}
              </button>
            ))}
          </span>
        )}
        <button
          type="button"
          className="denoise-overlay__close"
          aria-label={text.hidePreview}
          title={text.hidePreview}
          onClick={config.onClose}
        >
          ×
        </button>
      </div>
    </div>
  )
}
