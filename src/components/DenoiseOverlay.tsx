import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { mixDenoised } from '../lib/denoise'
import type { DenoisePreview } from '../lib/denoisePreview'
import type { OverlayFrame } from './CropOverlay'

export type DenoiseOverlayConfig = {
  preview: DenoisePreview
  showAfter: boolean
  strength: number
  onShowAfter: (after: boolean) => void
  onClose: () => void
}

const stop = (e: ReactPointerEvent) => e.stopPropagation()

/**
 * The noise reduction preview on the photo itself: the denoised crop drawn over the spot it came
 * from, so zooming the canvas in compares it with the photo around it. Only its buttons take
 * clicks; panning and zooming go through to the canvas.
 */
export function DenoiseOverlay({ frame, config }: { frame: OverlayFrame; config: DenoiseOverlayConfig }) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const { preview, showAfter, strength } = config
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = preview.width
    canvas.height = preview.height
    const pixels: Uint8ClampedArray<ArrayBuffer> = showAfter
      ? mixDenoised(preview.before, preview.after, strength, new Uint8ClampedArray(preview.before.length))
      : new Uint8ClampedArray(preview.before)
    canvas.getContext('2d')?.putImageData(new ImageData(pixels, preview.width, preview.height), 0, 0)
  }, [preview, showAfter, strength])

  const sx = frame.width / preview.frameWidth
  const sy = frame.height / preview.frameHeight
  return (
    <div
      className="denoise-overlay"
      style={{
        left: frame.left + preview.x * sx,
        top: frame.top + preview.y * sy,
        width: preview.width * sx,
        height: preview.height * sy,
      }}
    >
      <canvas
        ref={canvasRef}
        className="denoise-overlay__canvas"
        role="img"
        aria-label={`${text.title}: ${showAfter ? text.after : text.before}`}
      />
      <div className="denoise-overlay__bar" onPointerDown={stop}>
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
