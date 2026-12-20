import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { getDenoiseStatus, mixDenoised, subscribeDenoise } from '../lib/denoise'
import type { DenoisePreview, DenoiseSpot } from '../lib/denoisePreview'
import type { OverlayFrame } from './CropOverlay'

export type DenoiseOverlayConfig = {
  /** The last result, if it still matches the photo and its edits. */
  preview: DenoisePreview | null
  /** A spot being denoised: shown as an empty square, in place of the preview. */
  pending: DenoiseSpot | null
  showAfter: boolean
  strength: number
  onShowAfter: (after: boolean) => void
  /** Dropped at a new spot: its centre, in the rendered photo's pixels. */
  onMove: (center: { x: number; y: number }) => void
  onClose: () => void
}

/** Below this many screen pixels a press is a click, not a drag. */
const DRAG_SLOP = 4

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

/**
 * The noise reduction preview on the photo itself: the denoised crop drawn over the spot it came
 * from, so zooming the canvas in compares it with the photo around it. Drag the square to denoise
 * another spot. Only the square and its buttons take the pointer; panning and zooming elsewhere
 * go through to the canvas.
 */
export function DenoiseOverlay({ frame, config }: { frame: OverlayFrame; config: DenoiseOverlayConfig }) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const { preview, pending, showAfter, strength } = config
  const status = useSyncExternalStore(subscribeDenoise, getDenoiseStatus, getDenoiseStatus)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef<{ id: number; startX: number; startY: number; moved: boolean } | null>(null)
  /** Drag offset in screen pixels, while dragging. */
  const [offset, setOffset] = useState<{ dx: number; dy: number } | null>(null)

  const spot: DenoiseSpot | null = pending ?? preview
  const result = !pending && !offset ? preview : null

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

  if (!spot) return null
  const sx = frame.width / spot.frameWidth
  const sy = frame.height / spot.frameHeight
  const w = spot.width * sx
  const h = spot.height * sy
  // Keep the dragged square inside the photo.
  const clampX = (dx: number) => Math.min(frame.width - w - spot.x * sx, Math.max(-spot.x * sx, dx))
  const clampY = (dy: number) => Math.min(frame.height - h - spot.y * sy, Math.max(-spot.y * sy, dy))
  const dx = offset ? clampX(offset.dx) : 0
  const dy = offset ? clampY(offset.dy) : 0

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || dragRef.current) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== e.pointerId) return
    e.stopPropagation()
    const mx = e.clientX - drag.startX
    const my = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(mx, my) < DRAG_SLOP) return
    drag.moved = true
    setOffset({ dx: mx, dy: my })
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== e.pointerId) return
    e.stopPropagation()
    dragRef.current = null
    setOffset(null)
    if (!drag.moved || e.type === 'pointercancel') return
    const fx = clampX(e.clientX - drag.startX) / sx
    const fy = clampY(e.clientY - drag.startY) / sy
    config.onMove({ x: spot.x + fx + spot.width / 2, y: spot.y + fy + spot.height / 2 })
  }

  const working =
    pending && !offset
      ? status.phase === 'downloading'
        ? text.downloading(Math.round(status.progress * 100))
        : text.working(status.phase === 'working' ? Math.round(status.progress * 100) : 0)
      : null

  return (
    <div
      className={offset ? 'denoise-overlay denoise-overlay--dragging' : 'denoise-overlay'}
      style={{ left: frame.left + spot.x * sx + dx, top: frame.top + spot.y * sy + dy, width: w, height: h }}
    >
      <div
        className="denoise-overlay__square"
        role="button"
        aria-label={text.moveSquare}
        title={text.moveSquare}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={stop}
        onDoubleClick={stop}
      >
        {result && (
          <canvas
            ref={canvasRef}
            className="denoise-overlay__canvas"
            role="img"
            aria-label={`${text.title}: ${showAfter ? text.after : text.before}`}
          />
        )}
        {working && (
          <span className="denoise-overlay__status" role="status">
            {working}
          </span>
        )}
      </div>
      {!offset && (
        <div className="denoise-overlay__bar" onPointerDown={stop}>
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
      )}
    </div>
  )
}
