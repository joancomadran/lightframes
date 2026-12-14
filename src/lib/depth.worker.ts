import * as ort from 'onnxruntime-web/webgpu'
import { loadModel, post, type AiRequest } from './aiModels'

/*
 * Depth estimation for the lens blur (see aiModels.ts). Depth Anything V2 on
 * the GPU when it has shader-f16 (as the 3D mode needs), else on the CPU;
 * FastDepth only if that fails too. The result is a
 * nearness map at the size asked for, 0 = farthest, 255 = nearest.
 */

ort.env.wasm.numThreads = 1

const IMAGENET_MEAN = [0.485, 0.456, 0.406]
const IMAGENET_STD = [0.229, 0.224, 0.225]
/** Long side of the Depth Anything input; a multiple of 14. */
const DEPTH_ANYTHING_EDGE = 518
const FASTDEPTH_SIZE = [320, 256] as const
const FASTDEPTH_RANGE = { near: 0.6, far: 8 }

type Runner = {
  /** Model input size for a photo of this shape. */
  size: (width: number, height: number) => [number, number]
  run: (rgba: Uint8ClampedArray, width: number, height: number) => Promise<Float32Array>
}

async function gpuAdapter(): Promise<GPUAdapter | null> {
  if (!('gpu' in navigator)) return null
  return (await (navigator as Navigator & { gpu: GPU }).gpu.requestAdapter().catch(() => null)) ?? null
}

function nchw(rgba: Uint8ClampedArray, pixels: number, imagenet: boolean): Float32Array {
  const out = new Float32Array(pixels * 3)
  for (let c = 0; c < 3; c++) {
    const mean = imagenet ? IMAGENET_MEAN[c]! : 0
    const std = imagenet ? IMAGENET_STD[c]! : 1
    const plane = c * pixels
    for (let p = 0; p < pixels; p++) out[plane + p] = (rgba[p * 4 + c]! / 255 - mean) / std
  }
  return out
}

async function runSession(
  session: ort.InferenceSession,
  input: Float32Array,
  width: number,
  height: number,
): Promise<Float32Array> {
  const tensor = new ort.Tensor('float32', input, [1, 3, height, width])
  const outputs = await session.run({ [session.inputNames[0]!]: tensor })
  const out = outputs[session.outputNames[0]!]!
  const data = (await out.getData()) as Float32Array
  out.dispose()
  return data
}

async function depthAnything(provider: 'webgpu' | 'wasm'): Promise<Runner> {
  const bytes = await loadModel('depth')
  const session = await ort.InferenceSession.create(bytes, { executionProviders: [provider] })
  return {
    size: (width, height) => {
      const scale = DEPTH_ANYTHING_EDGE / Math.max(width, height)
      const snap = (v: number) => Math.max(14, Math.round((v * scale) / 14) * 14)
      return [snap(width), snap(height)]
    },
    run: async (rgba, width, height) => {
      const raw = await runSession(session, nchw(rgba, width * height, true), width, height)
      // Relative inverse depth: bigger is nearer.
      let lo = Infinity
      let hi = -Infinity
      for (const v of raw) {
        if (Number.isNaN(v)) continue
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
      const span = hi - lo
      const out = new Float32Array(raw.length)
      if (span > 0) for (let i = 0; i < raw.length; i++) out[i] = Number.isNaN(raw[i]!) ? 0 : (raw[i]! - lo) / span
      return out
    },
  }
}

async function fastDepth(gpu: boolean): Promise<Runner> {
  const bytes = await loadModel('depthLite')
  const create = (provider: 'webgpu' | 'wasm') =>
    ort.InferenceSession.create(bytes.slice(0), { executionProviders: [provider] })
  const session = gpu ? await create('webgpu').catch(() => create('wasm')) : await create('wasm')
  const { near, far } = FASTDEPTH_RANGE
  const span = Math.log(far / near)
  return {
    size: () => [FASTDEPTH_SIZE[0], FASTDEPTH_SIZE[1]],
    run: async (rgba, width, height) => {
      const raw = await runSession(session, nchw(rgba, width * height, false), width, height)
      // Metric depth in metres: log-scaled so near distances get most of the range.
      const out = new Float32Array(raw.length)
      for (let i = 0; i < raw.length; i++) {
        const v = raw[i]!
        if (Number.isNaN(v)) continue
        out[i] = Math.min(1, Math.max(0, 1 - Math.log(Math.min(far, Math.max(near, v)) / near) / span))
      }
      return out
    },
  }
}

let runner: Promise<Runner> | null = null

function getRunner(): Promise<Runner> {
  runner ??= (async () => {
    const adapter = await gpuAdapter()
    let chosen: Runner | null = null
    if (adapter?.features.has('shader-f16')) chosen = await depthAnything('webgpu').catch(() => null)
    // Depth Anything also runs on the CPU (slower); FastDepth is the last resort, as it is weak outdoors.
    chosen ??= await depthAnything('wasm').catch(() => null)
    chosen ??= await fastDepth(Boolean(adapter))
    // Whichever model was downloaded, clear both download statuses.
    post({ kind: 'ready', model: 'depthLite' })
    post({ kind: 'ready', model: 'depth' })
    return chosen
  })().catch((err: unknown) => {
    runner = null
    throw err
  })
  return runner
}

/** Bilinear resize of RGBA (enough for a model input a few hundred pixels across). */
function resize(src: Uint8ClampedArray, sw: number, sh: number, dw: number, dh: number): Uint8ClampedArray {
  if (sw === dw && sh === dh) return src
  const out = new Uint8ClampedArray(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / dh - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / dw - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      for (let c = 0; c < 4; c++) {
        const a = src[(y0 * sw + x0) * 4 + c]!
        const b = src[(y0 * sw + x1) * 4 + c]!
        const d = src[(y1 * sw + x0) * 4 + c]!
        const e = src[(y1 * sw + x1) * 4 + c]!
        const top = a + (b - a) * tx
        out[(y * dw + x) * 4 + c] = top + (d + (e - d) * tx - top) * ty
      }
    }
  }
  return out
}

/** Bilinear resize of one float plane into bytes. */
function planeToBytes(src: Float32Array, sw: number, sh: number, dw: number, dh: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(dw * dh)
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / dh - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / dw - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      const top = src[y0 * sw + x0]! + (src[y0 * sw + x1]! - src[y0 * sw + x0]!) * tx
      const bottom = src[y1 * sw + x0]! + (src[y1 * sw + x1]! - src[y1 * sw + x0]!) * tx
      out[y * dw + x] = (top + (bottom - top) * ty) * 255
    }
  }
  return out
}

self.onmessage = async (e: MessageEvent<AiRequest>) => {
  const request = e.data
  if (request.kind === 'load') {
    getRunner().catch((err: unknown) => post({ kind: 'error', id: null, model: 'depth', message: String(err) }))
    return
  }
  if (request.kind !== 'depth') return
  try {
    const model = await getRunner()
    const { rgba, width, height } = request
    const [mw, mh] = model.size(width, height)
    const nearness = await model.run(resize(rgba, width, height, mw, mh), mw, mh)
    const data = planeToBytes(nearness, mw, mh, width, height)
    post({ kind: 'result', id: request.id, data }, [data.buffer])
  } catch (err) {
    post({ kind: 'error', id: request.id, model: 'depth', message: err instanceof Error ? err.message : String(err) })
  }
}
