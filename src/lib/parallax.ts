/**
 * Pure helpers for the 3D photo effect. No library import: the depth runtime
 * stays out of the initial bundle and is loaded only when a photo is open.
 *
 * Depth models are served from this origin (`/models/`), never from a CDN.
 * Depth Anything V2 Small is Apache-2.0. FastDepth is the on-device fallback
 * when the GPU has no shader-f16. See public/models/NOTICE.md.
 */

export const DEPTH_ANYTHING_URL = '/models/depth-anything-v2-small-q4f16.onnx'
export const FASTDEPTH_URL = '/models/fastdepth-320x256.onnx'

export const DEPTH_ANYTHING_SHA256 = 'eca72971aea64216d767c70c534160de53b5435b588d362bac6dbd5a73f9bf1e'
export const FASTDEPTH_SHA256 = 'dfc532a08f0ee34283d890d845e3824973f17240ad1d7eb617d9959ec8dc23c9'

/** Pinned fingerprints for the same-origin depth files. Keyed by pathname. */
export const PARALLAX_MODEL_HASHES: Record<string, string> = {
  [DEPTH_ANYTHING_URL]: DEPTH_ANYTHING_SHA256,
  [FASTDEPTH_URL]: FASTDEPTH_SHA256,
}

/** SHA-256 hex of model bytes, the same check the other on-device models use. */
export async function sha256Hex(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The pinned hash for a model URL, or null when the URL is not one of ours. */
export function modelHashForUrl(url: string): string | null {
  try {
    const path = new URL(url, 'https://lightframes.local').pathname
    return PARALLAX_MODEL_HASHES[path] ?? null
  } catch {
    return null
  }
}

/** Graph description passed to img-auto-parallax. URLs are same-origin paths. */
export type DepthModelSpec = {
  url: string
  label: string
  bytes: number
  inputName: string
  outputName: string
  multiple?: number
  fixedSize?: readonly [number, number]
  normalization: 'imagenet' | 'unit'
  output: { kind: 'relative' } | { kind: 'metric'; near: number; far: number }
  requiresF16?: boolean
  fallback?: DepthModelSpec
}

export function fastDepthModel(): DepthModelSpec {
  return {
    url: FASTDEPTH_URL,
    label: 'FastDepth',
    bytes: 5_420_454,
    inputName: 'input.1',
    outputName: '424',
    fixedSize: [320, 256],
    normalization: 'unit',
    output: { kind: 'metric', near: 0.6, far: 8 },
  }
}

/** Primary model, with a same-origin fallback and no third-party URL. */
export function parallaxModelSpec(): DepthModelSpec {
  return {
    url: DEPTH_ANYTHING_URL,
    label: 'Depth Anything V2 small',
    bytes: 19_126_267,
    inputName: 'pixel_values',
    outputName: 'predicted_depth',
    multiple: 14,
    normalization: 'imagenet',
    output: { kind: 'relative' },
    requiresF16: true,
    fallback: fastDepthModel(),
  }
}

export type ParallaxBlock = 'insecure' | 'webgpu'

/** Why the effect cannot start. Null means the browser exposes WebGPU in a secure context. */
export function parallaxBlockReason(env: { secure: boolean; webgpu: boolean }): ParallaxBlock | null {
  if (!env.secure) return 'insecure'
  if (!env.webgpu) return 'webgpu'
  return null
}

export function parallaxEnvironment(): { secure: boolean; webgpu: boolean } {
  const secure = typeof isSecureContext === 'undefined' ? false : isSecureContext
  const gpu = typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean(navigator.gpu)
  return { secure, webgpu: gpu }
}

export type ParallaxPath = 'horizontal' | 'circle' | 'zoom'
export type ParallaxAspect = '1:1' | '4:5' | '9:16'
export type ParallaxFollow = 'pointer' | 'tilt' | 'loop'

/** Instagram frames. Even sizes so H.264 encoders accept them. */
export const PARALLAX_ASPECTS: Record<ParallaxAspect, { width: number; height: number }> = {
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
}

export const PARALLAX_ASPECT_IDS: ParallaxAspect[] = ['1:1', '4:5', '9:16']
export const PARALLAX_PATHS: ParallaxPath[] = ['horizontal', 'circle', 'zoom']

export const MP4_FPS = 30
export const GIF_FPS = 10
export const GIF_LONG_EDGE = 480

const MIN_DURATION = 3
const MAX_DURATION = 6

export function clampDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return 4
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, seconds))
}

export function clampAmplitude(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

/**
 * Displacement of one seamless loop. `phase` is 0 at the first frame and 1
 * past the last, so phase 0 and phase 1 are the same pose. `amplitude` is 0–1.
 * Zoom breathes the scale; horizontal and circle steer the depth pointer.
 */
export function loopOffset(
  path: ParallaxPath,
  phase: number,
  amplitude: number,
): { x: number; y: number; scale: number } {
  const amp = clampAmplitude(amplitude)
  const theta = phase * Math.PI * 2
  if (path === 'horizontal') return { x: Math.sin(theta) * amp, y: 0, scale: 1 }
  if (path === 'circle') return { x: Math.sin(theta) * amp, y: Math.cos(theta) * amp, scale: 1 }
  const breath = (1 - Math.cos(theta)) / 2
  return { x: 0, y: 0, scale: 1 + breath * amp * 0.18 }
}

/** Library strength (fraction of image height, max 0.3) for a 0–1 amplitude. */
export function parallaxStrength(amplitude: number): number {
  return 0.02 + clampAmplitude(amplitude) * 0.1
}

export function frameCount(durationSeconds: number, fps: number): number {
  return Math.max(1, Math.round(clampDuration(durationSeconds) * fps))
}

/** Even GIF size, long edge capped so a photo loop stays small. */
export function gifSize(width: number, height: number, longEdge = GIF_LONG_EDGE): { width: number; height: number } {
  const scale = Math.min(1, longEdge / Math.max(width, height, 1))
  const even = (value: number) => Math.max(2, Math.round((value * scale) / 2) * 2)
  return { width: even(width), height: even(height) }
}

/** Where a source bitmap lands in a frame when it cover-fills, then zooms by `scale`. */
export function coverPlacement(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  scale: number,
): { dx: number; dy: number; dw: number; dh: number } {
  const cover = Math.max(dstW / Math.max(1, srcW), dstH / Math.max(1, srcH)) * Math.max(0.01, scale)
  const dw = srcW * cover
  const dh = srcH * cover
  return { dx: (dstW - dw) / 2, dy: (dstH - dh) / 2, dw, dh }
}
