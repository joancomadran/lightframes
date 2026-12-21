/** Browser canvas caps (Safari ~16k edge, ~268M px area). */
export const MAX_CANVAS_EDGE = 16384
export const MAX_CANVAS_AREA = 268_435_456
/**
 * iPhone and iPad Safari refuse any canvas over 16.7M px (4096 × 4096): the
 * canvas stays blank and toBlob returns null. That includes home screen apps.
 */
export const IOS_MAX_CANVAS_AREA = 16_777_216

/** iPhone, iPod or iPad, including iPadOS that reports itself as a Mac. */
export function isAppleTouchDevice() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPad|iPhone|iPod/.test(ua)) return true
  return /Macintosh/.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1
}

/** The canvas limits of the browser this runs in. */
export function deviceCanvasLimits() {
  return {
    edge: MAX_CANVAS_EDGE,
    area: isAppleTouchDevice() ? IOS_MAX_CANVAS_AREA : MAX_CANVAS_AREA,
  }
}

/**
 * @param {number} width
 * @param {number} height
 * @param {{ edge: number; area: number }} [limits] defaults to this browser's limits
 */
export function clampCanvasSize(width, height, limits = deviceCanvasLimits()) {
  let w = Math.max(1, Math.round(width))
  let h = Math.max(1, Math.round(height))
  const requestedWidth = w
  const requestedHeight = h
  let clamped = false

  if (w > limits.edge) {
    h = Math.max(1, Math.round(h * (limits.edge / w)))
    w = limits.edge
    clamped = true
  }
  if (h > limits.edge) {
    w = Math.max(1, Math.round(w * (limits.edge / h)))
    h = limits.edge
    clamped = true
  }
  if (w * h > limits.area) {
    const scale = Math.sqrt(limits.area / (w * h))
    w = Math.max(1, Math.floor(w * scale))
    h = Math.max(1, Math.floor(h * scale))
    clamped = true
  }

  return { width: w, height: h, clamped, requestedWidth, requestedHeight }
}
