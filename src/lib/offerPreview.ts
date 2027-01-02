import { loadExportSource } from '../hooks/useEditorSession'
import type { PhotoSession } from '../types/edits'
import { DEFAULT_EXPORT_OPTIONS } from '../types/edits'
import { MODELS } from './aiModels'
import { DENOISE_MODEL, denoiseRgba } from './denoise'
import { LAB_MODELS } from './denoiseLab'
import { currentDenoisePreview, getDenoisePreview } from './denoisePreview'
import { offerVisual, type OfferVisual } from './creatorOffer'
import type { ProUnlockSource } from './analytics'
import { exportEditedImage } from './renderPipeline'
import { upscaleCanvas } from './upscale'

export type OfferPreview = {
  beforeUrl: string
  afterUrl: string
  origin: 'photo' | 'sample'
}

export const OFFER_SAMPLES = {
  denoise: {
    beforeUrl: '/site/results/denoise-before.webp',
    afterUrl: '/site/results/denoise-after.webp',
  },
  upscale: {
    beforeUrl: '/site/results/upscale-before.webp',
    afterUrl: '/site/results/upscale-after.webp',
  },
  look: {
    beforeUrl: '/samples/pagoda.jpg',
    afterUrl: '/site/looks/film-pack/copper-afternoon.jpg',
  },
  logo: {
    beforeUrl: '/samples/twelve-apostles.jpg',
    afterUrl: '/samples/twelve-apostles.jpg',
  },
} as const

const LIVE_TIMEOUT_MS = 9000
const DENOISE_CROP = 256
const UPSCALE_CROP = 128

export function sampleOfferPreview(visual: OfferVisual): OfferPreview {
  const sample = OFFER_SAMPLES[visual]
  return { beforeUrl: sample.beforeUrl, afterUrl: sample.afterUrl, origin: 'sample' }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(null)
      },
    )
  })
}

async function cacheHas(cacheName: string, url: string): Promise<boolean> {
  try {
    const cache = await caches.open(cacheName)
    return Boolean(await cache.match(url))
  } catch {
    return false
  }
}

async function denoiseModelCached(): Promise<boolean> {
  const model = LAB_MODELS[DENOISE_MODEL]
  if (!(await cacheHas('lightframes-lab-models', model.model.url))) return false
  if (model.data && !(await cacheHas('lightframes-lab-models', model.data.url))) return false
  return true
}

async function upscaleModelCached(): Promise<boolean> {
  const url = new URL(MODELS.upscale.url, window.location.origin).href
  return cacheHas('lightframes-models', url)
}

function canvasFromRgba(rgba: Uint8ClampedArray, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not draw the crop')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0)
  return canvas
}

function cropAt(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  size: number,
  x: number,
  y: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const crop = Math.max(8, Math.min(size, width, height))
  const left = Math.max(0, Math.min(width - crop, x))
  const top = Math.max(0, Math.min(height - crop, y))
  const data = new Uint8ClampedArray(crop * crop * 4)
  for (let row = 0; row < crop; row++) {
    const from = ((top + row) * width + left) * 4
    data.set(source.subarray(from, from + crop * 4), row * crop * 4)
  }
  return { data, width: crop, height: crop }
}

function cropScore(source: Uint8ClampedArray, width: number, x: number, y: number, size: number): number {
  let sum = 0
  let sumSq = 0
  let count = 0
  for (let row = 0; row < size; row += 4) {
    for (let col = 0; col < size; col += 4) {
      const i = ((y + row) * width + (x + col)) * 4
      const luma = source[i]! * 0.3 + source[i + 1]! * 0.59 + source[i + 2]! * 0.11
      sum += luma
      sumSq += luma * luma
      count++
    }
  }
  if (!count) return 0
  const mean = sum / count
  return sumSq / count - mean * mean
}

/** Prefer a detailed crop over a flat sky or empty centre. */
function cropDetail(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  size: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const crop = Math.max(8, Math.min(size, width, height))
  const maxX = Math.max(0, width - crop)
  const maxY = Math.max(0, height - crop)
  let bestX = Math.floor(maxX / 2)
  let bestY = Math.floor(maxY / 2)
  let best = -1
  for (const fy of [0.2, 0.45, 0.7]) {
    for (const fx of [0.2, 0.5, 0.8]) {
      const x = Math.round(maxX * fx)
      const y = Math.round(maxY * fy)
      const score = cropScore(source, width, x, y, crop)
      if (score > best) {
        best = score
        bestX = x
        bestY = y
      }
    }
  }
  return cropAt(source, width, height, crop, bestX, bestY)
}

function cropDetailPair(
  beforeSrc: Uint8ClampedArray,
  afterSrc: Uint8ClampedArray,
  width: number,
  height: number,
  size: number,
): { before: Uint8ClampedArray; after: Uint8ClampedArray; width: number; height: number } {
  const crop = Math.max(8, Math.min(size, width, height))
  const maxX = Math.max(0, width - crop)
  const maxY = Math.max(0, height - crop)
  let bestX = Math.floor(maxX / 2)
  let bestY = Math.floor(maxY / 2)
  let best = -1
  for (const fy of [0.2, 0.45, 0.7]) {
    for (const fx of [0.2, 0.5, 0.8]) {
      const x = Math.round(maxX * fx)
      const y = Math.round(maxY * fy)
      const score = cropScore(beforeSrc, width, x, y, crop)
      if (score > best) {
        best = score
        bestX = x
        bestY = y
      }
    }
  }
  return {
    before: cropAt(beforeSrc, width, height, crop, bestX, bestY).data,
    after: cropAt(afterSrc, width, height, crop, bestX, bestY).data,
    width: crop,
    height: crop,
  }
}

function blobUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not encode the crop'))
        return
      }
      resolve(URL.createObjectURL(blob))
    }, 'image/jpeg', 0.86)
  })
}

async function renderPhotoCrop(photo: PhotoSession, edge: number): Promise<{
  canvas: HTMLCanvasElement
  data: Uint8ClampedArray
  width: number
  height: number
}> {
  const source = await loadExportSource(photo)
  const { blob } = await exportEditedImage(
    source,
    photo.edits,
    {
      ...DEFAULT_EXPORT_OPTIONS,
      format: 'png',
      maxEdge: edge,
      frame: null,
      upscale: 1,
      denoise: 0,
      watermark: { ...DEFAULT_EXPORT_OPTIONS.watermark, enabled: false },
      logo: { ...DEFAULT_EXPORT_OPTIONS.logo, enabled: false },
    },
    photo.name,
  )
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    bitmap.close()
    throw new Error('Could not read the photo')
  }
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { canvas, data: pixels.data, width: canvas.width, height: canvas.height }
}

async function liveDenoise(photo: PhotoSession): Promise<OfferPreview | null> {
  const existing = currentDenoisePreview(getDenoisePreview(), photo)
  if (existing) {
    const pair = cropDetailPair(existing.before, existing.after, existing.width, existing.height, DENOISE_CROP)
    return {
      beforeUrl: await blobUrl(canvasFromRgba(pair.before, pair.width, pair.height)),
      afterUrl: await blobUrl(canvasFromRgba(pair.after, pair.width, pair.height)),
      origin: 'photo',
    }
  }
  if (!(await denoiseModelCached())) return null
  const frame = await renderPhotoCrop(photo, 720)
  const crop = cropDetail(frame.data, frame.width, frame.height, DENOISE_CROP)
  const after = await denoiseRgba(crop.data, crop.width, crop.height)
  return {
    beforeUrl: await blobUrl(canvasFromRgba(crop.data, crop.width, crop.height)),
    afterUrl: await blobUrl(canvasFromRgba(after, crop.width, crop.height)),
    origin: 'photo',
  }
}

async function liveLook(photo: PhotoSession): Promise<OfferPreview | null> {
  const source = await loadExportSource(photo)
  const plain = {
    ...DEFAULT_EXPORT_OPTIONS,
    format: 'jpeg' as const,
    maxEdge: 640,
    frame: null,
    upscale: 1 as const,
    denoise: 0,
    watermark: { ...DEFAULT_EXPORT_OPTIONS.watermark, enabled: false },
    logo: { ...DEFAULT_EXPORT_OPTIONS.logo, enabled: false },
  }
  const beforeEdits = {
    ...photo.edits,
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
  }
  delete beforeEdits.lut
  delete beforeEdits.lutMix
  const before = await exportEditedImage(source, beforeEdits, plain, photo.name)
  const after = await exportEditedImage(source, photo.edits, plain, photo.name)
  return {
    beforeUrl: URL.createObjectURL(before.blob),
    afterUrl: URL.createObjectURL(after.blob),
    origin: 'photo',
  }
}

async function liveLogo(photo: PhotoSession): Promise<OfferPreview | null> {
  const source = await loadExportSource(photo)
  const plain = {
    ...DEFAULT_EXPORT_OPTIONS,
    format: 'jpeg' as const,
    maxEdge: 640,
    frame: null,
    upscale: 1 as const,
    denoise: 0,
    watermark: { ...DEFAULT_EXPORT_OPTIONS.watermark, enabled: false },
    logo: { ...DEFAULT_EXPORT_OPTIONS.logo, enabled: false },
  }
  const before = await exportEditedImage(source, photo.edits, plain, photo.name)
  const bitmap = await createImageBitmap(before.blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(bitmap, 0, 0)
  const mark = Math.max(28, Math.round(Math.min(canvas.width, canvas.height) * 0.16))
  const pad = Math.round(mark * 0.35)
  ctx.fillStyle = 'rgba(200, 245, 96, 0.92)'
  ctx.fillRect(canvas.width - mark - pad, canvas.height - mark - pad, mark, mark)
  ctx.fillStyle = '#141a12'
  ctx.font = `700 ${Math.round(mark * 0.42)}px Figtree, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('LF', canvas.width - pad - mark / 2, canvas.height - pad - mark / 2)
  return {
    beforeUrl: URL.createObjectURL(before.blob),
    afterUrl: await blobUrl(canvas),
    origin: 'photo',
  }
}

async function liveUpscale(photo: PhotoSession): Promise<OfferPreview | null> {
  // Prefer a cached model, but still try: the file is served from this site.
  void upscaleModelCached()
  const frame = await renderPhotoCrop(photo, 640)
  const crop = cropDetail(frame.data, frame.width, frame.height, UPSCALE_CROP)
  const input = canvasFromRgba(crop.data, crop.width, crop.height)
  const upscaled = await upscaleCanvas(input, 4)
  const before = document.createElement('canvas')
  before.width = upscaled.width
  before.height = upscaled.height
  const ctx = before.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'low'
  ctx.drawImage(input, 0, 0, before.width, before.height)
  return {
    beforeUrl: await blobUrl(before),
    afterUrl: await blobUrl(upscaled),
    origin: 'photo',
  }
}

/**
 * A before/after for the offer. Uses a crop of the open photo when that is fast
 * (preview already done, or the model is already on the device). Otherwise a sample.
 */
export async function buildOfferPreview(
  source: ProUnlockSource,
  photo: PhotoSession | null,
): Promise<OfferPreview> {
  const visual = offerVisual(source)
  const fallback = sampleOfferPreview(visual)
  if (!photo) return fallback
  const live =
    visual === 'denoise'
      ? await withTimeout(liveDenoise(photo), LIVE_TIMEOUT_MS)
      : visual === 'look'
        ? await withTimeout(liveLook(photo), LIVE_TIMEOUT_MS)
        : visual === 'logo'
          ? await withTimeout(liveLogo(photo), LIVE_TIMEOUT_MS)
          : await withTimeout(liveUpscale(photo), LIVE_TIMEOUT_MS)
  return live ?? fallback
}

export function revokeOfferPreview(preview: OfferPreview | null): void {
  if (!preview || preview.origin !== 'photo') return
  URL.revokeObjectURL(preview.beforeUrl)
  URL.revokeObjectURL(preview.afterUrl)
}
