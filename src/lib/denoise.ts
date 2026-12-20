import { coarseAiReason, trackAiFeatureCompleted, trackAiFeatureFailed, trackAiFeatureStarted } from './analytics'
import { LAB_MODELS, LAB_TILE, LAB_TILE_SMALL, type LabBackend, type LabModelId, type LabReply, type LabRequest } from './denoiseLab'

/*
 * AI noise reduction in the editor. Runs the denoise lab's worker (denoiseLab.worker.ts):
 * the same verified, cached download and the same 256 px tiles. SCUNet is the model:
 * Apache-2.0, 77 MB against NAFNet's 124 MB, and any input size, which phones handle better.
 *
 * WebGPU when the browser has it, else the CPU; a WebGPU failure retries once on the CPU.
 * The worker ends after a short idle spell (at once on phones): WASM memory only goes
 * back to the system when its worker ends. Phones run 128 px tiles, which need far less memory.
 *
 * A tab that runs out of memory is reloaded by the browser (Safari on iPhone does this)
 * with no JS error to catch. So a run leaves a mark in localStorage, cleared when it ends:
 * a mark found at the next load means the tab died mid-run. It is reported as out_of_memory,
 * and if the tab died on WebGPU, this device uses the CPU from then on.
 */

export const DENOISE_MODEL: LabModelId = 'scunet'

/** Download size shown before the first use, in MB. */
export const DENOISE_DOWNLOAD_MB = Math.round(
  (LAB_MODELS[DENOISE_MODEL].model.bytes + (LAB_MODELS[DENOISE_MODEL].data?.bytes ?? 0)) / 1_000_000,
)

const IDLE_MS = 30_000

export type DenoiseStatus =
  | { phase: 'idle' }
  | { phase: 'downloading'; progress: number }
  | { phase: 'working'; progress: number }
  | { phase: 'error'; message: string }

let status: DenoiseStatus = { phase: 'idle' }
const listeners = new Set<() => void>()

function setStatus(next: DenoiseStatus) {
  status = next
  for (const listener of listeners) listener()
}

export function subscribeDenoise(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getDenoiseStatus = (): DenoiseStatus => status

function isPhone(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
}

const RUNNING_KEY = 'lightframes:denoise-running'
const BACKEND_KEY = 'lightframes:denoise-backend'

type RunningMark = { backend: LabBackend; tile: number; step: string }

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage blocked: noise reduction still works, without the crash check.
  }
}

/** What the last page load was doing when the tab died, if it died mid-run. */
export type DenoiseCrash = { backend: LabBackend; tile: number; step: string; switchedToCpu: boolean }

function takeCrash(): DenoiseCrash | null {
  const raw = readStorage(RUNNING_KEY)
  if (!raw) return null
  writeStorage(RUNNING_KEY, null)
  let mark: Partial<RunningMark> = {}
  try {
    mark = JSON.parse(raw) as Partial<RunningMark>
  } catch {
    // A mark from an older build: still a crash.
  }
  const switchedToCpu = mark.backend === 'webgpu'
  if (switchedToCpu) writeStorage(BACKEND_KEY, 'wasm')
  trackAiFeatureFailed('denoise', 'out_of_memory')
  return { backend: mark.backend ?? 'wasm', tile: mark.tile ?? 0, step: mark.step ?? '', switchedToCpu }
}

const lastCrash: DenoiseCrash | null = typeof window === 'undefined' ? null : takeCrash()

/** Set when the previous page load died while removing noise; shown once in the panel. */
export const getDenoiseCrash = (): DenoiseCrash | null => lastCrash

function preferredBackend(): LabBackend {
  if (readStorage(BACKEND_KEY) === 'wasm') return 'wasm'
  return typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm'
}

function tileSize(): number {
  return isPhone() ? LAB_TILE_SMALL : LAB_TILE
}

let running: RunningMark | null = null

function markRunning(step: string) {
  if (!running) return
  running.step = step
  writeStorage(RUNNING_KEY, JSON.stringify(running))
}

function clearRunning() {
  running = null
  writeStorage(RUNNING_KEY, null)
}

// Leaving the page mid-run is not a crash. A tab the browser kills never gets this event.
if (typeof window !== 'undefined') window.addEventListener('pagehide', clearRunning)

type Job = {
  resolve: (data: Uint8ClampedArray) => void
  reject: (error: Error) => void
  onProgress?: (fraction: number) => void
}

let worker: Worker | null = null
let backend: LabBackend = preferredBackend()
let nextId = 1
const jobs = new Map<number, Job>()
let idleTimer: ReturnType<typeof setTimeout> | null = null

function endWorker() {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  worker?.terminate()
  worker = null
}

function scheduleIdleEnd() {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  if (jobs.size > 0) return
  if (isPhone()) endWorker()
  else idleTimer = setTimeout(endWorker, IDLE_MS)
}

function failAll(message: string) {
  clearRunning()
  for (const [id, job] of jobs) {
    jobs.delete(id)
    job.reject(new Error(message))
  }
}

function onReply(event: MessageEvent<LabReply>) {
  const reply = event.data
  if (reply.kind === 'progress') {
    setStatus({ phase: 'downloading', progress: reply.total ? reply.loaded / reply.total : 0 })
  } else if (reply.kind === 'ready') {
    if (jobs.size === 0) clearRunning()
    if (status.phase === 'downloading') setStatus(jobs.size > 0 ? { phase: 'working', progress: 0 } : { phase: 'idle' })
  } else if (reply.kind === 'step') {
    const progress = reply.done / reply.total
    setStatus({ phase: 'working', progress })
    jobs.get(reply.id)?.onProgress?.(progress)
  } else if (reply.kind === 'result') {
    const job = jobs.get(reply.id)
    jobs.delete(reply.id)
    if (jobs.size === 0) {
      clearRunning()
      setStatus({ phase: 'idle' })
    }
    job?.resolve(reply.data)
    scheduleIdleEnd()
  } else if (reply.kind === 'error') {
    const job = reply.id !== null ? jobs.get(reply.id) : undefined
    if (reply.id !== null) jobs.delete(reply.id)
    if (jobs.size === 0) clearRunning()
    setStatus({ phase: 'error', message: reply.message })
    job?.reject(new Error(reply.message))
    scheduleIdleEnd()
  } else if (reply.kind === 'trace') {
    markRunning(reply.step)
  }
}

function getWorker(): Worker {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  if (worker) return worker
  const created = new Worker(new URL('./denoiseLab.worker.ts', import.meta.url), { type: 'module' })
  created.onmessage = onReply
  created.onerror = (event) => {
    event.preventDefault()
    worker = null
    setStatus({ phase: 'error', message: 'The AI worker crashed' })
    failAll('The AI worker crashed')
  }
  worker = created
  return created
}

/** Start the model download early, when the option is picked. */
export function preloadDenoiser(): void {
  if (!running) {
    running = { backend, tile: tileSize(), step: 'load' }
    markRunning(running.step)
  }
  getWorker().postMessage({ kind: 'load', model: DENOISE_MODEL, backend } satisfies LabRequest)
  scheduleIdleEnd()
}

function run(rgba: Uint8ClampedArray<ArrayBuffer>, width: number, height: number, onProgress?: (f: number) => void) {
  return new Promise<Uint8ClampedArray>((resolve, reject) => {
    const id = nextId++
    jobs.set(id, { resolve, reject, onProgress })
    if (status.phase !== 'downloading') setStatus({ phase: 'working', progress: 0 })
    const tile = tileSize()
    running = { backend, tile, step: `start ${width}×${height}` }
    markRunning(running.step)
    const request: LabRequest = { kind: 'run', id, model: DENOISE_MODEL, backend, rgba, width, height, tile }
    getWorker().postMessage(request, [rgba.buffer])
  })
}

/** The model could not be downloaded (a dropped connection, a corrupted file), as opposed to failing to run. */
export function isDownloadError(error: unknown): boolean {
  return error instanceof Error && /download (interrupted|failed|is corrupted|is larger)/.test(error.message)
}

/**
 * The model's output for an RGBA image, at full strength. Alpha is kept.
 * `rgba` is copied, so the caller keeps its pixels.
 */
export async function denoiseRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  onProgress?: (fraction: number) => void,
): Promise<Uint8ClampedArray> {
  trackAiFeatureStarted('denoise')
  try {
    let result: Uint8ClampedArray
    try {
      result = await run(new Uint8ClampedArray(rgba), width, height, onProgress)
    } catch (error) {
      // A failed download is the network, not the GPU: the CPU would only download again.
      if (backend !== 'webgpu' || isDownloadError(error)) throw error
      console.warn('AI noise reduction: WebGPU failed, retrying on the CPU', error)
      // Some GPUs load the model but fail to run it: the CPU is slower but works.
      backend = 'wasm'
      endWorker()
      result = await run(new Uint8ClampedArray(rgba), width, height, onProgress)
    }
    trackAiFeatureCompleted('denoise')
    return result
  } catch (error) {
    trackAiFeatureFailed('denoise', coarseAiReason(error))
    throw error
  }
}

/**
 * Mix the denoised pixels over the original: 0 keeps the original, 1 is the model's output.
 * `out` may be `original` itself, so a big export does not hold a third copy.
 */
export function mixDenoised<T extends Uint8ClampedArray>(
  original: Uint8ClampedArray,
  denoised: Uint8ClampedArray,
  strength: number,
  out: T = new Uint8ClampedArray(original.length) as T,
): T {
  const s = Math.min(1, Math.max(0, strength))
  for (let i = 0; i < original.length; i += 4) {
    out[i] = original[i]! + (denoised[i]! - original[i]!) * s
    out[i + 1] = original[i + 1]! + (denoised[i + 1]! - original[i + 1]!) * s
    out[i + 2] = original[i + 2]! + (denoised[i + 2]! - original[i + 2]!) * s
    out[i + 3] = original[i + 3]!
  }
  return out
}

/** Denoise a canvas in place at `strength` (0–1). */
export async function denoiseCanvas(
  canvas: HTMLCanvasElement,
  strength: number,
  onProgress?: (fraction: number) => void,
): Promise<HTMLCanvasElement> {
  const { width, height } = canvas
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not read the photo')
  const pixels = ctx.getImageData(0, 0, width, height)
  const denoised = await denoiseRgba(pixels.data, width, height, onProgress)
  mixDenoised(pixels.data, denoised, strength, pixels.data)
  ctx.putImageData(pixels, 0, 0)
  return canvas
}
