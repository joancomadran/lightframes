/**
 * JPEG/PNG/WebP encode for export canvases.
 *
 * Chrome (and Safari) leave a canvas blank once it exceeds the browser's
 * area/edge cap, and `toBlob` then returns null. Encoding can also fail
 * transiently under memory pressure. This helper sizes the bitmap to the
 * device limits *before* pixels are written, retries `toBlob`, and falls
 * back to `toDataURL` / `OffscreenCanvas.convertToBlob` at the same size.
 */
import { clampCanvasSize, deviceCanvasLimits } from './canvasLimits.js'
import type { ExportFailReason } from './analytics'

export class ExportEncodeError extends Error {
  readonly reason: ExportFailReason

  constructor(reason: ExportFailReason, message: string) {
    super(message)
    this.name = 'ExportEncodeError'
    this.reason = reason
  }
}

export type RgbaImage = {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** True when a canvas of this size cannot be encoded in this browser. */
export function canvasExceedsLimits(
  width: number,
  height: number,
  limits = deviceCanvasLimits(),
): boolean {
  const w = Math.max(0, Math.round(width))
  const h = Math.max(0, Math.round(height))
  return w < 1 || h < 1 || w > limits.edge || h > limits.edge || w * h > limits.area
}

/** Box-filter an RGBA buffer down to `width`×`height`. No-op when the size already matches. */
export function downscaleRgba(image: RgbaImage, width: number, height: number): RgbaImage {
  const dw = Math.max(1, Math.round(width))
  const dh = Math.max(1, Math.round(height))
  if (dw === image.width && dh === image.height) return image
  const out = new Uint8ClampedArray(new ArrayBuffer(dw * dh * 4))
  const xScale = image.width / dw
  const yScale = image.height / dh
  for (let y = 0; y < dh; y++) {
    const y0 = Math.floor(y * yScale)
    const y1 = Math.max(y0 + 1, Math.min(image.height, Math.floor((y + 1) * yScale)))
    for (let x = 0; x < dw; x++) {
      const x0 = Math.floor(x * xScale)
      const x1 = Math.max(x0 + 1, Math.min(image.width, Math.floor((x + 1) * xScale)))
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let n = 0
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * image.width + xx) * 4
          r += image.data[i]!
          g += image.data[i + 1]!
          b += image.data[i + 2]!
          a += image.data[i + 3]!
          n++
        }
      }
      const o = (y * dw + x) * 4
      out[o] = r / n
      out[o + 1] = g / n
      out[o + 2] = b / n
      out[o + 3] = a / n
    }
  }
  return { data: out, width: dw, height: dh }
}

/**
 * Draw `image` onto a new canvas that fits this browser's limits.
 * Oversized bitmaps are scaled first: a canvas over the cap stays blank.
 */
export function canvasFromRgba(image: RgbaImage): HTMLCanvasElement {
  if (typeof document === 'undefined') {
    throw new ExportEncodeError('encode', 'Could not create export canvas')
  }
  const size = clampCanvasSize(image.width, image.height)
  const pixels = size.clamped ? downscaleRgba(image, size.width, size.height) : image
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ExportEncodeError('encode', 'Could not create export canvas')
  const imageData =
    typeof ImageData === 'function'
      ? new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height)
      : null
  if (!imageData) throw new ExportEncodeError('encode', 'Could not create export canvas')
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

export function releaseCanvas(canvas: HTMLCanvasElement | OffscreenCanvas | null | undefined): void {
  if (!canvas) return
  canvas.width = 0
  canvas.height = 0
}

function encodeQuality(mime: string, quality: number | undefined): number | undefined {
  if (mime === 'image/png') return undefined
  if (typeof quality !== 'number' || !Number.isFinite(quality)) return 0.92
  return Math.min(1, Math.max(0.1, quality))
}

function blobFromDataUrl(url: string): Blob | null {
  if (!url.startsWith('data:') || url === 'data:,' || url === 'data:') return null
  const comma = url.indexOf(',')
  if (comma < 0) return null
  const header = url.slice(0, comma)
  const payload = url.slice(comma + 1)
  const mime = /^data:([^;,]+)/.exec(header)?.[1] ?? 'image/jpeg'
  try {
    const binary = atob(payload)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes.length > 0 ? new Blob([bytes], { type: mime }) : null
  } catch {
    return null
  }
}

function toBlobOnce(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number | undefined,
): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality)
    } catch (error) {
      reject(error)
    }
  })
}

async function encodeWithOffscreen(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number | undefined,
): Promise<Blob | null> {
  if (typeof OffscreenCanvas !== 'function') return null
  let offscreen: OffscreenCanvas | null = null
  try {
    offscreen = new OffscreenCanvas(canvas.width, canvas.height)
    const ctx = offscreen.getContext('2d') as Canvas2D | null
    if (!ctx) return null
    ctx.drawImage(canvas, 0, 0)
    return await offscreen.convertToBlob({ type: mime, quality })
  } catch {
    return null
  } finally {
    releaseCanvas(offscreen)
  }
}

function throwEncodeFailure(canvas: HTMLCanvasElement, mime: string): never {
  if (canvas.width < 1 || canvas.height < 1) {
    throw new ExportEncodeError('to_blob_null', `Failed to encode ${mime}: empty canvas`)
  }
  if (canvasExceedsLimits(canvas.width, canvas.height)) {
    throw new ExportEncodeError('canvas_too_large', `Canvas too large to encode ${mime}`)
  }
  throw new ExportEncodeError('to_blob_null', `Failed to encode ${mime}`)
}

/**
 * Encode a painted canvas. Retries `toBlob`, then `toDataURL`, then
 * OffscreenCanvas, all at the same pixel size. Does not downscale a canvas
 * that is already over the browser cap: those bitmaps are blank.
 */
export async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mime = 'image/jpeg',
  quality?: number,
): Promise<Blob> {
  const q = encodeQuality(mime, quality)
  if (canvas.width < 1 || canvas.height < 1) {
    throw new ExportEncodeError('to_blob_null', `Failed to encode ${mime}: empty canvas`)
  }
  if (canvasExceedsLimits(canvas.width, canvas.height)) {
    throw new ExportEncodeError('canvas_too_large', `Canvas too large to encode ${mime}`)
  }

  let blob: Blob | null = null
  try {
    blob = await toBlobOnce(canvas, mime, q)
  } catch (error) {
    if (error instanceof ExportEncodeError) throw error
    // Fall through to the other encoders.
  }
  if (blob && blob.size > 0) return blob

  try {
    blob = await toBlobOnce(canvas, mime, q)
  } catch {
    blob = null
  }
  if (blob && blob.size > 0) return blob

  try {
    blob = blobFromDataUrl(canvas.toDataURL(mime, q))
  } catch {
    blob = null
  }
  if (blob && blob.size > 0) return blob

  blob = await encodeWithOffscreen(canvas, mime, q)
  if (blob && blob.size > 0) return blob

  throwEncodeFailure(canvas, mime)
}

/** User-facing export error. Reasons stay coarse; nothing about the photo is included. */
export function exportFailedMessage(
  reason: ExportFailReason,
  copy: {
    exportFailed: string
    exportFailedMemory: string
    exportFailedTooLarge: string
    exportFailedEncode: string
    exportFailedDecode: string
    exportFailedWorker: string
  },
): string {
  if (reason === 'out_of_memory') return copy.exportFailedMemory
  if (reason === 'canvas_too_large') return copy.exportFailedTooLarge
  if (reason === 'to_blob_null' || reason === 'encode' || reason === 'metadata') return copy.exportFailedEncode
  if (reason === 'decode_error') return copy.exportFailedDecode
  if (reason === 'worker_error') return copy.exportFailedWorker
  return copy.exportFailed
}
