/**
 * Logo watermark geometry. Size and margin are fractions of the photo's short
 * edge, so the mark stays in the same place on a phone crop and a full export.
 */
export type LogoPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

export type LogoWatermark = {
  enabled: boolean
  position: LogoPosition
  /** Logo width as a fraction of the image short edge. */
  size: number
  /** 0–1. */
  opacity: number
  /** Gap from the chosen edge, as a fraction of the short edge. */
  margin: number
}

export const LOGO_POSITIONS: LogoPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]

export const DEFAULT_LOGO_WATERMARK: LogoWatermark = {
  enabled: false,
  position: 'bottom-right',
  size: 0.18,
  opacity: 0.85,
  margin: 0.04,
}

export type LogoBox = { x: number; y: number; w: number; h: number }

/** Place a logo of `logoW`×`logoH` inside `area`. */
export function logoPlacement(
  area: { x: number; y: number; w: number; h: number },
  logo: { width: number; height: number },
  mark: LogoWatermark,
): LogoBox {
  const short = Math.min(area.w, area.h)
  const targetW = Math.max(8, mark.size * short)
  const scale = targetW / Math.max(1, logo.width)
  const w = targetW
  const h = Math.max(1, logo.height * scale)
  const pad = Math.max(0, mark.margin * short)
  const left = area.x + pad
  const right = area.x + area.w - pad - w
  const top = area.y + pad
  const bottom = area.y + area.h - pad - h
  const midX = area.x + (area.w - w) / 2
  const midY = area.y + (area.h - h) / 2
  const x =
    mark.position.endsWith('left') ? left : mark.position.endsWith('right') ? right : midX
  const y = mark.position.startsWith('top')
    ? top
    : mark.position.startsWith('bottom')
      ? bottom
      : midY
  return { x, y, w, h }
}

export function drawLogoWatermark(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  logoSize: { width: number; height: number },
  mark: LogoWatermark,
  area: { x: number; y: number; w: number; h: number },
): void {
  if (!mark.enabled) return
  const box = logoPlacement(area, logoSize, mark)
  ctx.save()
  ctx.globalAlpha = Math.min(1, Math.max(0, mark.opacity))
  ctx.drawImage(image, box.x, box.y, box.w, box.h)
  ctx.restore()
}
