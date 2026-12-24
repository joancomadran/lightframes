import { ImageData as NapiImageData } from '@napi-rs/canvas'
import sharp from 'sharp'
import {
  computeAutoTone,
  computeAutoWhiteBalance,
  prepareBase,
  processImageSync,
  type BaseImage,
  type RenderSource,
} from '../../../src/lib/imageProcessing.ts'
import { computeHistogram } from '../../../src/lib/histogram.ts'
import {
  DEFAULT_EDITS,
  cloneEdits,
  mergeEdits,
  type EditParams,
  type ExportFormat,
} from '../../../src/types/edits.ts'
import type { createRasterCanvas } from './polyfill.ts'

export const PREVIEW_EDGE = 512
export const EXPORT_MAX_EDGE = 8192
export const STATS_EDGE = 1024

export type RasterCanvas = ReturnType<typeof createRasterCanvas>

export type DevelopedImage = {
  data: Uint8ClampedArray
  width: number
  height: number
}

function asSource(canvas: RasterCanvas): RenderSource {
  return canvas as unknown as RenderSource
}

export function preparePhoto(canvas: RasterCanvas, edits: EditParams, maxEdge: number): BaseImage {
  const base = prepareBase(asSource(canvas), edits, maxEdge)
  if (!base) throw new Error('Could not prepare the image for develop')
  return base
}

export function developPhoto(canvas: RasterCanvas, edits: EditParams, maxEdge: number): DevelopedImage {
  const base = preparePhoto(canvas, edits, maxEdge)
  const imageData = new NapiImageData(base.data.slice(), base.width, base.height)
  processImageSync(imageData as unknown as ImageData, edits)
  return { data: imageData.data, width: imageData.width, height: imageData.height }
}

export function autoEditParams(canvas: RasterCanvas, current: EditParams): EditParams {
  const base = preparePhoto(canvas, current, STATS_EDGE)
  const wb = computeAutoWhiteBalance(base)
  const withWb = mergeEdits(current, wb)
  const tone = computeAutoTone(base, withWb)
  return mergeEdits(withWb, tone)
}

export function channelMeans(image: DevelopedImage): { r: number; g: number; b: number; luminance: number } {
  let r = 0
  let g = 0
  let b = 0
  const pixels = image.width * image.height
  for (let i = 0; i < image.data.length; i += 4) {
    r += image.data[i]!
    g += image.data[i + 1]!
    b += image.data[i + 2]!
  }
  const n = pixels || 1
  return {
    r: r / n,
    g: g / n,
    b: b / n,
    luminance: statsFromDeveloped(image).meanLuminance,
  }
}

export function statsFromDeveloped(image: DevelopedImage): {
  histogram: { r: number[]; g: number[]; b: number[]; lum: number[] }
  clipping: { shadowPixels: number; highlightPixels: number; totalPixels: number; shadowPct: number; highlightPct: number }
  meanLuminance: number
} {
  const imageData = { data: image.data, width: image.width, height: image.height } as ImageData
  const { bins, clipping } = computeHistogram(imageData)
  let lumSum = 0
  for (let i = 0; i < 256; i++) lumSum += i * bins.lum[i]!
  const total = clipping.totalPixels || 1
  return {
    histogram: {
      r: Array.from(bins.r),
      g: Array.from(bins.g),
      b: Array.from(bins.b),
      lum: Array.from(bins.lum),
    },
    clipping: {
      ...clipping,
      shadowPct: Math.round((clipping.shadowPixels / total) * 1000) / 10,
      highlightPct: Math.round((clipping.highlightPixels / total) * 1000) / 10,
    },
    meanLuminance: Math.round((lumSum / total) * 10) / 10,
  }
}

export async function encodeImage(
  image: DevelopedImage,
  format: ExportFormat,
  quality: number,
): Promise<Buffer> {
  const pipeline = sharp(Buffer.from(image.data.buffer, image.data.byteOffset, image.data.byteLength), {
    raw: { width: image.width, height: image.height, channels: 4 },
  })
  const q = Math.min(100, Math.max(1, Math.round(quality)))
  if (format === 'png') return pipeline.png().toBuffer()
  if (format === 'webp') return pipeline.webp({ quality: q }).toBuffer()
  return pipeline.jpeg({ quality: q, mozjpeg: true }).toBuffer()
}

export function defaultEdits(): EditParams {
  return cloneEdits(DEFAULT_EDITS)
}
