import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { LAB_MODELS, LAB_TILE, LAB_TILE_SMALL, type LabBackend, type LabModelId, type LabReply, type LabRequest } from '../lib/denoiseLab'
import { imageForSession } from '../lib/imageImport'
import { decodeRawLinear, isRawFile, type LinearImage } from '../lib/rawDecode'

/*
 * /lab/denoise: pick a photo, click a spot, and compare NAFNet and SCUNet on a crop at 100 %,
 * or time a whole photo. Nothing is uploaded: the models download once and run here.
 */

const MODEL_IDS: LabModelId[] = ['nafnet', 'scunet']
const SAMPLES = [
  { file: 'opera-night.jpg', label: 'Ópera de noche' },
  { file: 'pagoda.jpg', label: 'Pagoda' },
  { file: 'twelve-apostles.jpg', label: 'Doce Apóstoles' },
]

type Source = {
  name: string
  width: number
  height: number
  rgba: Uint8ClampedArray<ArrayBuffer>
  /** RAW only: the scene-linear decode, re-rendered when the exposure push changes. */
  linear?: LinearImage
}

type ModelState =
  | { status: 'idle' }
  | { status: 'loading'; loaded: number; total: number }
  | { status: 'ready'; backend: LabBackend; loadMs: number }
  | { status: 'error'; message: string }

type CropResult = { data: Uint8ClampedArray<ArrayBuffer>; ms: number; backend: LabBackend }

type Run = {
  model: LabModelId
  backend: LabBackend
  what: 'recorte' | 'foto completa'
  width: number
  height: number
  ms: number
  tiles: number
}

type Pending = {
  resolve: (reply: Extract<LabReply, { kind: 'result' }>) => void
  reject: (err: Error) => void
  onStep?: (done: number, total: number) => void
}

const TRACE_KEY = 'lightframes:denoise-lab-trace'

type TraceEntry = { at: string; model: LabModelId | ''; step: string }

/** Written synchronously on every step, so it survives the tab being closed for lack of memory. */
function writeTrace(entry: Omit<TraceEntry, 'at'>, reset = false) {
  try {
    const list: TraceEntry[] = reset ? [] : (JSON.parse(localStorage.getItem(TRACE_KEY) ?? '[]') as TraceEntry[])
    list.push({ ...entry, at: new Date().toLocaleTimeString() })
    localStorage.setItem(TRACE_KEY, JSON.stringify(list.slice(-40)))
  } catch {
    // Storage blocked: the lab still works, without the crash report.
  }
}

function readTrace(): TraceEntry[] {
  try {
    return JSON.parse(localStorage.getItem(TRACE_KEY) ?? '[]') as TraceEntry[]
  } catch {
    return []
  }
}

function isPhone(): boolean {
  return window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
}

function formatMB(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

function megapixels(width: number, height: number): number {
  return (width * height) / 1_000_000
}

/** Linear RAW to 8-bit sRGB: auto exposure (99th percentile of the brightest channel to 0.9), then a push in EV. */
function renderLinear(image: LinearImage, ev: number): Uint8ClampedArray<ArrayBuffer> {
  const n = image.width * image.height
  const samples: number[] = []
  const step = Math.max(1, Math.floor(n / 50_000))
  for (let i = 0; i < n; i += step) {
    const j = i * 3
    samples.push(Math.max(image.data[j]!, image.data[j + 1]!, image.data[j + 2]!) * image.scale)
  }
  samples.sort((a, b) => a - b)
  const p99 = samples[Math.floor(samples.length * 0.99)] || 1
  const gain = (0.9 / p99) * 2 ** ev
  const lut = new Uint8ClampedArray(4096)
  for (let k = 0; k < 4096; k++) {
    const v = Math.min(1, (k / 4095) * gain)
    lut[k] = Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255)
  }
  const out = new Uint8ClampedArray(n * 4)
  const toBin = 4095 * image.scale
  for (let i = 0; i < n; i++) {
    const j = i * 3
    const o = i * 4
    out[o] = lut[Math.min(4095, Math.round(image.data[j]! * toBin))]!
    out[o + 1] = lut[Math.min(4095, Math.round(image.data[j + 1]! * toBin))]!
    out[o + 2] = lut[Math.min(4095, Math.round(image.data[j + 2]! * toBin))]!
    out[o + 3] = 255
  }
  return out
}

async function bitmapToSource(name: string, blob: Blob): Promise<Source> {
  const bitmap = await createImageBitmap(blob)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
  const source = { name, width: bitmap.width, height: bitmap.height, rgba: data as Uint8ClampedArray<ArrayBuffer> }
  bitmap.close()
  return source
}

function cropOf(source: Source, cx: number, cy: number, size: number) {
  const width = Math.min(size, source.width)
  const height = Math.min(size, source.height)
  const left = Math.max(0, Math.min(source.width - width, Math.round(cx - width / 2)))
  const top = Math.max(0, Math.min(source.height - height, Math.round(cy - height / 2)))
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const from = ((top + y) * source.width + left) * 4
    rgba.set(source.rgba.subarray(from, from + width * 4), y * width * 4)
  }
  return { left, top, width, height, rgba }
}

/** `original` + strength × (`denoised` − `original`), the same mix an intensity slider would use. */
function blend(original: Uint8ClampedArray, denoised: Uint8ClampedArray, strength: number) {
  const out = new Uint8ClampedArray(original.length)
  for (let i = 0; i < original.length; i += 4) {
    out[i] = original[i]! + (denoised[i]! - original[i]!) * strength
    out[i + 1] = original[i + 1]! + (denoised[i + 1]! - original[i + 1]!) * strength
    out[i + 2] = original[i + 2]! + (denoised[i + 2]! - original[i + 2]!) * strength
    out[i + 3] = 255
  }
  return out
}

function Pixels({ rgba, width, height, zoom, label }: { rgba: Uint8ClampedArray; width: number; height: number; zoom: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0)
  }, [rgba, width, height])
  return <canvas ref={ref} aria-label={label} style={{ width: width * zoom, height: height * zoom }} />
}

export default function DenoiseLab() {
  const workerRef = useRef<{ worker: Worker; model: LabModelId; backend: LabBackend } | null>(null)
  const pending = useRef(new Map<number, Pending>())
  const nextId = useRef(1)
  const overviewRef = useRef<HTMLCanvasElement>(null)

  const [gpu, setGpu] = useState<{ available: boolean; adapter: string }>({ available: false, adapter: 'comprobando…' })
  const [backendChoice, setBackendChoice] = useState<'auto' | LabBackend>('auto')
  /** SCUNet's tile side; NAFNet's input is fixed at 256. Phones start small, as the editor does. */
  const [scunetTile, setScunetTile] = useState(LAB_TILE)
  const [models, setModels] = useState<Record<LabModelId, ModelState>>({
    nafnet: { status: 'idle' },
    scunet: { status: 'idle' },
  })
  const [source, setSource] = useState<Source | null>(null)
  const [loadingSource, setLoadingSource] = useState<string | null>(null)
  const [ev, setEv] = useState(0)
  const [center, setCenter] = useState<{ x: number; y: number } | null>(null)
  const [cropSize, setCropSize] = useState(512)
  const [crop, setCrop] = useState<ReturnType<typeof cropOf> | null>(null)
  const [results, setResults] = useState<Partial<Record<LabModelId, CropResult>>>({})
  const [busy, setBusy] = useState<{ label: string; model: LabModelId } | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [strength, setStrength] = useState(100)
  const [zoom, setZoom] = useState(1)
  const [runs, setRuns] = useState<Run[]>([])
  const [error, setError] = useState<string | null>(null)
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [which, setWhich] = useState<'both' | LabModelId>('both')
  const [crashed, setCrashed] = useState<TraceEntry[] | null>(null)

  const backend: LabBackend = backendChoice === 'auto' ? (gpu.available ? 'webgpu' : 'wasm') : backendChoice

  useEffect(() => {
    if (window.innerWidth < 700) {
      setCropSize(256)
      setWhich('nafnet')
    }
    if (isPhone()) setScunetTile(LAB_TILE_SMALL)
    const last = readTrace()
    if (last.length && last[last.length - 1]!.step !== 'terminado') setCrashed(last)
    const gpuApi = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ info?: { vendor?: string; architecture?: string; description?: string } } | null> } }).gpu
    if (!gpuApi) {
      setGpu({ available: false, adapter: 'sin WebGPU en este navegador' })
      return
    }
    gpuApi
      .requestAdapter()
      .then((adapter) => {
        if (!adapter) return setGpu({ available: false, adapter: 'WebGPU sin adaptador' })
        const info = adapter.info
        const name = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' · ')
        setGpu({ available: true, adapter: name || 'adaptador WebGPU' })
      })
      .catch(() => setGpu({ available: false, adapter: 'WebGPU no disponible' }))
  }, [])

  const handleReply = useCallback((event: MessageEvent<LabReply>) => {
    const reply = event.data
    if (reply.kind === 'trace') {
      writeTrace({ model: reply.model, step: reply.step })
    } else if (reply.kind === 'progress') {
      setModels((m) => ({ ...m, [reply.model]: { status: 'loading', loaded: reply.loaded, total: reply.total } }))
    } else if (reply.kind === 'ready') {
      setModels((m) => ({ ...m, [reply.model]: { status: 'ready', backend: reply.backend, loadMs: reply.loadMs } }))
    } else if (reply.kind === 'step') {
      pending.current.get(reply.id)?.onStep?.(reply.done, reply.total)
    } else if (reply.kind === 'result') {
      pending.current.get(reply.id)?.resolve(reply)
      pending.current.delete(reply.id)
    } else if (reply.kind === 'error') {
      setModels((m) => ({ ...m, [reply.model]: { status: 'error', message: reply.message } }))
      if (reply.id !== null) {
        pending.current.get(reply.id)?.reject(new Error(reply.message))
        pending.current.delete(reply.id)
      }
    }
  }, [])

  /** One model in memory at a time: switching model ends the other model's worker. */
  const workerFor = useCallback(
    (model: LabModelId): Worker => {
      const current = workerRef.current
      if (current && current.model === model && current.backend === backend) return current.worker
      if (current) {
        current.worker.terminate()
        const ended = current.model
        setModels((m) => (m[ended].status === 'ready' ? { ...m, [ended]: { status: 'idle' } } : m))
      }
      const worker = new Worker(new URL('../lib/denoiseLab.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = handleReply
      worker.onerror = () => setError('El navegador ha cerrado el proceso del modelo, seguramente por falta de memoria.')
      workerRef.current = { worker, model, backend }
      return worker
    },
    [backend, handleReply],
  )

  /** On phones, end the model's worker as soon as its result arrives, before the page draws it. */
  const releaseOnPhone = useCallback(() => {
    if (!isPhone()) return
    const current = workerRef.current
    if (!current) return
    current.worker.terminate()
    workerRef.current = null
    const ended = current.model
    setModels((m) => ({ ...m, [ended]: { status: 'idle' } }))
    writeTrace({ model: ended, step: 'memoria del modelo liberada' })
  }, [])

  useEffect(() => () => workerRef.current?.worker.terminate(), [])

  const run = useCallback(
    (model: LabModelId, rgba: Uint8ClampedArray<ArrayBuffer>, width: number, height: number, onStep?: Pending['onStep']) => {
      const id = nextId.current++
      return new Promise<Extract<LabReply, { kind: 'result' }>>((resolve, reject) => {
        pending.current.set(id, { resolve, reject, onStep })
        const tile = model === 'scunet' ? scunetTile : LAB_TILE
        const request: LabRequest = { kind: 'run', id, model, backend, rgba, width, height, tile }
        workerFor(model).postMessage(request, [rgba.buffer])
      })
    },
    [backend, scunetTile, workerFor],
  )

  // The overview: the photo scaled to the page, with the crop's square on it.
  useEffect(() => {
    const canvas = overviewRef.current
    if (!canvas || !source) return
    const maxWidth = Math.min(900, canvas.parentElement?.clientWidth ?? 900)
    const scale = Math.min(1, maxWidth / source.width, 520 / source.height)
    canvas.width = Math.round(source.width * scale)
    canvas.height = Math.round(source.height * scale)
    const full = new OffscreenCanvas(source.width, source.height)
    full.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(source.rgba), source.width, source.height), 0, 0)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(full, 0, 0, canvas.width, canvas.height)
    if (crop) {
      ctx.strokeStyle = '#c8f560'
      ctx.lineWidth = 2
      ctx.strokeRect(crop.left * scale, crop.top * scale, crop.width * scale, crop.height * scale)
    }
    canvas.dataset.scale = String(scale)
  }, [source, crop])

  useEffect(() => {
    if (!source) return
    const at = center ?? { x: source.width / 2, y: source.height / 2 }
    setCrop(cropOf(source, at.x, at.y, cropSize))
    setResults({})
  }, [source, center, cropSize])

  // RAW: re-render from the linear decode when the exposure push changes.
  useEffect(() => {
    setSource((current) => (current?.linear ? { ...current, rgba: renderLinear(current.linear, ev) } : current))
  }, [ev])

  const openFile = async (file: File) => {
    setError(null)
    setLoadingSource(file.name)
    try {
      if (isRawFile(file)) {
        const linear = await decodeRawLinear(file, { halfSize: false })
        setSource({ name: file.name, width: linear.width, height: linear.height, rgba: renderLinear(linear, ev), linear })
      } else {
        setSource(await bitmapToSource(file.name, await imageForSession(file)))
      }
      setCenter(null)
    } catch (err) {
      setError(`No se ha podido abrir ${file.name}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setLoadingSource(null)
    }
  }

  const openSample = async (file: string) => {
    setError(null)
    setLoadingSource(file)
    try {
      const response = await fetch(`/samples/${file}`)
      setSource(await bitmapToSource(file, await response.blob()))
      setCenter(null)
    } catch (err) {
      setError(`No se ha podido abrir ${file}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setLoadingSource(null)
    }
  }

  const pickSpot = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const scale = Number(canvas.dataset.scale) || 1
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height
    setCenter({ x: x / scale, y: y / scale })
  }

  const compareCrop = async () => {
    if (!crop) return
    setError(null)
    setResults({})
    for (const model of which === 'both' ? MODEL_IDS : [which]) {
      setBusy({ label: `${LAB_MODELS[model].name}: recorte`, model })
      setProgress(null)
      try {
        writeTrace({ model, step: `inicio: recorte ${crop.width}×${crop.height}, ${backend}, bloque ${model === 'scunet' ? scunetTile : LAB_TILE}` }, true)
        const reply = await run(model, crop.rgba.slice(), crop.width, crop.height, (done, total) => setProgress({ done, total }))
        writeTrace({ model, step: 'resultado recibido' })
        releaseOnPhone()
        setResults((r) => ({ ...r, [model]: { data: reply.data, ms: reply.ms, backend: reply.backend } }))
        setRuns((r) => [...r, { model, backend: reply.backend, what: 'recorte', width: crop.width, height: crop.height, ms: reply.ms, tiles: reply.tiles }])
      } catch (err) {
        setError(`${LAB_MODELS[model].name}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
    setBusy(null)
    setProgress(null)
  }

  const runFull = async (model: LabModelId) => {
    if (!source) return
    setError(null)
    setBusy({ label: `${LAB_MODELS[model].name}: foto completa`, model })
    setProgress(null)
    if (download) URL.revokeObjectURL(download.url)
    setDownload(null)
    try {
      writeTrace({ model, step: `inicio: foto completa ${source.width}×${source.height}, ${backend}, bloque ${model === 'scunet' ? scunetTile : LAB_TILE}` }, true)
      const reply = await run(model, source.rgba.slice(), source.width, source.height, (done, total) => setProgress({ done, total }))
      writeTrace({ model, step: 'resultado recibido' })
      releaseOnPhone()
      setRuns((r) => [...r, { model, backend: reply.backend, what: 'foto completa', width: source.width, height: source.height, ms: reply.ms, tiles: reply.tiles }])
      const canvas = new OffscreenCanvas(source.width, source.height)
      canvas.getContext('2d')!.putImageData(new ImageData(reply.data, source.width, source.height), 0, 0)
      const blob = await canvas.convertToBlob({ type: 'image/png' })
      setDownload({ url: URL.createObjectURL(blob), name: `${source.name.replace(/\.[^.]+$/, '')}-${model}.png` })
    } catch (err) {
      setError(`${LAB_MODELS[model].name}: ${err instanceof Error ? err.message : String(err)}`)
    }
    setBusy(null)
    setProgress(null)
  }

  // The page drew the result without being closed: the run is over.
  useEffect(() => {
    if (runs.length) writeTrace({ model: runs[runs.length - 1]!.model, step: 'terminado' })
  }, [runs])

  const report = () => {
    const lines = [
      `Navegador: ${navigator.userAgent}`,
      `WebGPU: ${gpu.adapter}`,
      ...MODEL_IDS.map((id) => {
        const state = models[id]
        return `${LAB_MODELS[id].name}: ${state.status === 'ready' ? `cargado en ${(state.loadMs / 1000).toFixed(1)} s (${state.backend})` : state.status}`
      }),
      '',
      'modelo | backend | qué | tamaño | tiempo | s por MP | estimado 24 MP',
      ...runs.map((r) => {
        const mp = megapixels(r.width, r.height)
        const perMp = r.ms / 1000 / mp
        return `${LAB_MODELS[r.model].name} | ${r.backend} | ${r.what} | ${r.width}×${r.height} (${mp.toFixed(2)} MP) | ${(r.ms / 1000).toFixed(2)} s | ${perMp.toFixed(2)} s | ${(perMp * 24).toFixed(0)} s`
      }),
    ]
    return lines.join('\n')
  }

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('No se ha podido copiar. Selecciona la tabla y cópiala a mano.')
    }
  }

  const s = strength / 100

  return (
    <main className="lab">
      <header>
        <h1>Prueba de reducción de ruido con IA</h1>
        <p>
          Compara NAFNet y SCUNet sobre tus fotos. Todo se ejecuta en este navegador: los modelos se descargan una vez desde
          Hugging Face y tu foto no se sube.
        </p>
      </header>

      {crashed && (
        <section className="lab__panel lab__crash" role="alert">
          <h2>La última prueba no terminó</h2>
          <p>Seguramente el navegador cerró la pestaña por falta de memoria. Estos fueron los últimos pasos:</p>
          <ol>
            {crashed.slice(-8).map((entry, i) => (
              <li key={i}>
                {entry.at} · {entry.model && `${LAB_MODELS[entry.model].name}: `}
                {entry.step}
              </li>
            ))}
          </ol>
          <div className="lab__row">
            <button
              type="button"
              className="lab__button lab__button--quiet"
              onClick={() => void navigator.clipboard.writeText(crashed.map((e) => `${e.at} ${e.model} ${e.step}`).join('\n') + `\n${navigator.userAgent}`)}
            >
              Copiar estos pasos
            </button>
            <button type="button" className="lab__button lab__button--quiet" onClick={() => setCrashed(null)}>
              Cerrar
            </button>
          </div>
        </section>
      )}

      <section className="lab__panel">
        <h2>1. Equipo y modelos</h2>
        <p>
          WebGPU: <strong>{gpu.adapter}</strong>
        </p>
        <p className="lab__note">
          Solo hay un modelo en memoria a la vez. En el móvil, prueba un modelo cada vez: son modelos grandes (fp32) y el
          navegador puede cerrar la pestaña si se queda sin memoria.
        </p>
        <label className="lab__row">
          Ejecutar en{' '}
          <select value={backendChoice} onChange={(e) => setBackendChoice(e.target.value as 'auto' | LabBackend)}>
            <option value="auto">Automático ({gpu.available ? 'GPU' : 'CPU'})</option>
            <option value="webgpu" disabled={!gpu.available}>
              GPU (WebGPU)
            </option>
            <option value="wasm">CPU (WASM, 1 hilo)</option>
          </select>
        </label>
        <label className="lab__row">
          Bloque de SCUNet{' '}
          <select value={scunetTile} onChange={(e) => setScunetTile(Number(e.target.value))}>
            <option value={LAB_TILE}>{LAB_TILE} px (más rápido, más memoria)</option>
            <option value={LAB_TILE_SMALL}>{LAB_TILE_SMALL} px (como el editor en el móvil)</option>
          </select>
        </label>
        <table className="lab__table">
          <thead>
            <tr>
              <th>Modelo</th>
              <th>Licencia</th>
              <th>Entrenado con</th>
              <th>Descarga</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {MODEL_IDS.map((id) => {
              const spec = LAB_MODELS[id]
              const state = models[id]
              return (
                <tr key={id}>
                  <td>
                    <a href={spec.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {spec.name}
                    </a>
                  </td>
                  <td>
                    <a href={spec.licenseUrl} target="_blank" rel="noopener noreferrer">
                      {spec.license}
                    </a>
                  </td>
                  <td>{spec.trainedOn}</td>
                  <td>{formatMB(spec.model.bytes + (spec.data?.bytes ?? 0))} (fp32)</td>
                  <td>
                    {state.status === 'idle' && 'Se descarga al usarlo'}
                    {state.status === 'loading' && `Descargando ${Math.round((state.loaded / Math.max(1, state.total)) * 100)} %`}
                    {state.status === 'ready' && `Listo en ${(state.loadMs / 1000).toFixed(1)} s (${state.backend})`}
                    {state.status === 'error' && <span className="lab__error">{state.message}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section className="lab__panel">
        <h2>2. Foto</h2>
        <p>
          Usa una foto tuya con ISO alto, mejor en RAW: las fotos de ejemplo tienen poco ruido. Admite RAW, JPEG, PNG y HEIC.
        </p>
        <div className="lab__row">
          <label className="lab__button">
            Abrir foto…
            <input
              type="file"
              accept="image/*,.arw,.cr2,.cr3,.nef,.nrw,.dng,.raf,.orf,.rw2,.pef,.srw,.heic,.heif"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void openFile(file)
                e.target.value = ''
              }}
            />
          </label>
          {SAMPLES.map((sample) => (
            <button key={sample.file} type="button" className="lab__button lab__button--quiet" onClick={() => void openSample(sample.file)}>
              {sample.label}
            </button>
          ))}
        </div>
        {loadingSource && <p>Abriendo {loadingSource}…</p>}
        {source?.linear && (
          <label className="lab__row">
            Subir la exposición del RAW (para ver el ruido de sombras):
            <select value={ev} onChange={(e) => setEv(Number(e.target.value))}>
              {[0, 1, 2, 3].map((v) => (
                <option key={v} value={v}>
                  +{v} EV
                </option>
              ))}
            </select>
          </label>
        )}
        {source && (
          <>
            <p>
              {source.name} · {source.width}×{source.height} ({megapixels(source.width, source.height).toFixed(1)} MP). Haz clic
              en la foto para elegir el recorte.
            </p>
            <canvas ref={overviewRef} className="lab__overview" onClick={pickSpot} aria-label="Foto: haz clic para elegir el recorte" />
          </>
        )}
      </section>

      {source && crop && (
        <section className="lab__panel">
          <h2>3. Comparar</h2>
          <div className="lab__row">
            <label>
              Recorte{' '}
              <select value={cropSize} onChange={(e) => setCropSize(Number(e.target.value))}>
                {[256, 384, 512].map((v) => (
                  <option key={v} value={v}>
                    {v} px
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="lab__button" disabled={busy !== null} onClick={() => void compareCrop()}>
              Comparar recorte
            </button>
            <label>
              Modelos{' '}
              <select value={which} onChange={(e) => setWhich(e.target.value as 'both' | LabModelId)}>
                <option value="both">Los dos, uno tras otro</option>
                <option value="nafnet">Solo NAFNet</option>
                <option value="scunet">Solo SCUNet</option>
              </select>
            </label>
            <label>
              Intensidad {strength} %{' '}
              <input type="range" min={0} max={100} value={strength} onChange={(e) => setStrength(Number(e.target.value))} />
            </label>
            <label>
              Zoom{' '}
              <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))}>
                <option value={1}>100 %</option>
                <option value={2}>200 %</option>
              </select>
            </label>
          </div>
          {busy && (
            <p role="status">
              {busy.label}
              {progress
                ? ` · bloque ${progress.done} de ${progress.total}`
                : models[busy.model].status === 'ready'
                  ? ' · procesando…'
                  : ' · cargando modelo…'}
            </p>
          )}
          <div className="lab__compare">
            <figure>
              <Pixels rgba={crop.rgba} width={crop.width} height={crop.height} zoom={zoom} label="Original" />
              <figcaption>Original</figcaption>
            </figure>
            {MODEL_IDS.map((id) => {
              const result = results[id]
              return (
                <figure key={id}>
                  {result ? (
                    <Pixels rgba={blend(crop.rgba, result.data, s)} width={crop.width} height={crop.height} zoom={zoom} label={LAB_MODELS[id].name} />
                  ) : (
                    <div className="lab__placeholder" style={{ width: crop.width * zoom, height: crop.height * zoom }} />
                  )}
                  <figcaption>
                    {LAB_MODELS[id].name}
                    {result && ` · ${(result.ms / 1000).toFixed(2)} s (${result.backend})`}
                  </figcaption>
                </figure>
              )
            })}
          </div>

          <h3>Foto completa (velocidad real)</h3>
          <div className="lab__row">
            {MODEL_IDS.map((id) => (
              <button key={id} type="button" className="lab__button lab__button--quiet" disabled={busy !== null} onClick={() => void runFull(id)}>
                {LAB_MODELS[id].name}
              </button>
            ))}
            {download && (
              <a className="lab__button" href={download.url} download={download.name}>
                Descargar resultado (PNG)
              </a>
            )}
          </div>
        </section>
      )}

      {error && (
        <p className="lab__error" role="alert">
          {error}
        </p>
      )}

      {runs.length > 0 && (
        <section className="lab__panel">
          <h2>4. Resultados</h2>
          <table className="lab__table">
            <thead>
              <tr>
                <th>Modelo</th>
                <th>Dónde</th>
                <th>Qué</th>
                <th>Tamaño</th>
                <th>Tiempo</th>
                <th>s por MP</th>
                <th>Estimado 24 MP</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r, i) => {
                const mp = megapixels(r.width, r.height)
                const perMp = r.ms / 1000 / mp
                return (
                  <tr key={i}>
                    <td>{LAB_MODELS[r.model].name}</td>
                    <td>{r.backend === 'webgpu' ? 'GPU' : 'CPU'}</td>
                    <td>{r.what}</td>
                    <td>
                      {r.width}×{r.height}
                    </td>
                    <td>{(r.ms / 1000).toFixed(2)} s</td>
                    <td>{perMp.toFixed(2)} s</td>
                    <td>{Math.round(perMp * 24)} s</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p>
            La primera pasada en GPU incluye la preparación de los shaders: repite el recorte para ver el tiempo real.
          </p>
          <button type="button" className="lab__button" onClick={() => void copyReport()}>
            {copied ? 'Copiado' : 'Copiar resultados'}
          </button>
        </section>
      )}
    </main>
  )
}
