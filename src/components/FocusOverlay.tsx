import type { MouseEvent as ReactMouseEvent } from 'react'
import { frameToSource, sourceToFrame, type HealGeometry } from '../lib/heal'
import type { OverlayFrame } from './CropOverlay'

export type FocusOverlayConfig = {
  /** Current focus in source space, if one was picked. */
  focus?: { x: number; y: number }
  onPick: (focus: { x: number; y: number }) => void
  label: string
}

const stop = (e: ReactMouseEvent) => e.stopPropagation()

/** Click or tap the photo to choose what the lens blur keeps sharp. */
export function FocusOverlay({
  frame,
  geometry,
  config,
}: {
  frame: OverlayFrame
  geometry: HealGeometry
  config: FocusOverlayConfig
}) {
  const marker = config.focus ? sourceToFrame(geometry, config.focus.x, config.focus.y) : null
  return (
    <div
      className="focus-overlay"
      role="button"
      aria-label={config.label}
      style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        const rect = e.currentTarget.getBoundingClientRect()
        const p = frameToSource(
          geometry,
          (e.clientX - rect.left) / Math.max(1, rect.width),
          (e.clientY - rect.top) / Math.max(1, rect.height),
        )
        config.onPick({ x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) })
      }}
      onClick={stop}
      onDoubleClick={stop}
    >
      {marker && (
        <span
          className="focus-overlay__marker"
          aria-hidden="true"
          style={{ left: marker.x * frame.width, top: marker.y * frame.height }}
        />
      )}
    </div>
  )
}
