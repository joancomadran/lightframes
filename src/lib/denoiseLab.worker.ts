import * as ort from 'onnxruntime-web/webgpu'
import {
  LAB_MODELS,
  LAB_PAD,
  LAB_TILE,
  labTileStarts,
  type LabBackend,
  type LabFile,
  type LabModelId,
  type LabReply,
  type LabRequest,
} from './denoiseLab'

/*
 * Denoise lab worker: downloads a model (verified, cached), runs it on 256 px tiles
 * on WebGPU or the CPU (WASM), and stitches the middles of the tiles back together.
 * The page runs one worker per model and ends it before starting the other: WASM memory
 * only goes back to the system when its worker ends, and phones have little to spare.
 */

ort.env.wasm.numThreads = 1

const CACHE_NAME = 'lightframes-lab-models'
/** Cuts in a row, with no new bytes in between, before a download counts as failed. */
const DOWNLOAD_ATTEMPTS = 3

function post(reply: LabReply, transfer: Transferable[] = []) {
  ;(self as unknown as Worker).postMessage(reply, transfer)
}

function trace(model: LabModelId, step: string) {
  post({ kind: 'trace', model, step })
}

async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Downloads one file into a buffer of its known size. When the connection drops, it asks for the
 * rest with a Range request and carries on from the byte where it stopped, so a cut halfway through
 * 73 MB costs a second, not the whole download. It gives up after DOWNLOAD_ATTEMPTS cuts in a row
 * with no new bytes in between.
 */
async function download(
  file: LabFile,
  model: LabModelId,
  onBytes: (loaded: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(file.bytes)
  let loaded = 0
  let failures = 0
  while (loaded < bytes.length) {
    const from = loaded
    try {
      const response = await fetch(file.url, from > 0 ? { headers: { Range: `bytes=${from}-` } } : undefined)
      if (!response.ok || !response.body) throw new Error(`download failed (${response.status})`)
      // A server that ignores Range sends the whole file again: take it from the start.
      if (from > 0 && response.status !== 206) loaded = 0
      const reader = response.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (loaded + value.length > bytes.length) throw new Error('the download is larger than expected')
        bytes.set(value, loaded)
        loaded += value.length
        onBytes(loaded)
      }
      if (loaded < bytes.length) throw new Error('the connection closed early')
    } catch (error) {
      if (loaded > from) failures = 0
      failures += 1
      if (failures >= DOWNLOAD_ATTEMPTS) {
        throw new Error(`${model}: download interrupted at ${loaded} of ${bytes.length} bytes (${String(error)})`)
      }
      trace(model, `descarga cortada en ${loaded} bytes, reintentando`)
      await wait(1000 * failures)
    }
  }
  return bytes
}

/**
 * One file of a model, verified. A copy that already matched its SHA-256 comes from Cache Storage;
 * otherwise it is downloaded, checked, and then stored. Storing is a bonus: when the browser refuses
 * it (no space, private window), the model still runs, it is just downloaded again next time.
 */
async function fetchVerified(file: LabFile, model: LabModelId, onBytes: (loaded: number) => void): Promise<Uint8Array> {
  const cache = await caches.open(CACHE_NAME).catch(() => null)
  // A small marker entry records that the cached copy already matched its SHA-256,
  // so later loads skip hashing 100 MB again (Safari copies the buffer to hash it).
  // A query, not a #fragment: Cache Storage ignores fragments, so a fragment marker
  // would overwrite the model itself with "ok".
  const marker = `${file.url}${file.url.includes('?') ? '&' : '?'}lightframes-verified=${file.sha256}`
  if (cache) {
    try {
      const cached = await cache.match(file.url)
      if (cached && (await cache.match(marker))) {
        trace(model, 'leyendo de la caché')
        const bytes = await cached.arrayBuffer()
        if (bytes.byteLength === file.bytes) {
          onBytes(bytes.byteLength)
          return new Uint8Array(bytes)
        }
      }
    } catch {
      // A cache that cannot be read is the same as an empty one.
    }
    await cache.delete(marker).catch(() => false)
    await cache.delete(file.url).catch(() => false)
  }

  trace(model, 'descargando')
  const bytes = await download(file, model, onBytes)
  trace(model, 'comprobando SHA-256')
  if ((await sha256(bytes.buffer)) !== file.sha256) throw new Error(`${model}: the download is corrupted, try again`)
  if (cache) {
    try {
      await cache.put(
        file.url,
        new Response(bytes, {
          headers: { 'content-type': 'application/octet-stream' },
        }),
      )
      await cache.put(marker, new Response('ok'))
    } catch (error) {
      console.warn(`${model}: could not keep the model in the cache, it will be downloaded again next time`, error)
      await cache.delete(file.url).catch(() => false)
    }
  }
  return bytes
}

const sessions = new Map<string, Promise<ort.InferenceSession>>()

function getSession(model: LabModelId, backend: LabBackend): Promise<ort.InferenceSession> {
  const key = `${model}:${backend}`
  let session = sessions.get(key)
  if (!session) {
    session = (async () => {
      const spec = LAB_MODELS[model]
      const total = spec.model.bytes + (spec.data?.bytes ?? 0)
      let graphBytes = 0
      let dataBytes = 0
      const report = () =>
        post({
          kind: 'progress',
          model,
          loaded: graphBytes + dataBytes,
          total,
        })
      const started = performance.now()
      const [graph, data] = await Promise.all([
        fetchVerified(spec.model, model, (n) => {
          graphBytes = n
          report()
        }),
        spec.data
          ? fetchVerified(spec.data, model, (n) => {
              dataBytes = n
              report()
            })
          : Promise.resolve(null),
      ])
      // No memory arena or memory pattern: they keep the largest buffers ever used reserved,
      // which phones cannot spare. A little slower, much less held.
      const options: ort.InferenceSession.SessionOptions = {
        executionProviders: [backend],
        enableCpuMemArena: false,
        enableMemPattern: false,
      }
      if (spec.data && data) options.externalData = [{ path: spec.data.path, data }]
      trace(model, `creando la sesión (${backend})`)
      const created = await ort.InferenceSession.create(graph, options)
      trace(model, `sesión lista (${backend})`)
      post({
        kind: 'ready',
        model,
        backend,
        loadMs: Math.round(performance.now() - started),
      })
      return created
    })().catch((err: unknown) => {
      sessions.delete(key)
      throw err
    })
    sessions.set(key, session)
  }
  return session
}

async function denoise(
  id: number,
  model: LabModelId,
  backend: LabBackend,
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tile: number,
): Promise<{
  data: Uint8ClampedArray<ArrayBuffer>
  ms: number
  tiles: number
}> {
  const spec = LAB_MODELS[model]
  if (tile % 8 !== 0 || tile <= 2 * LAB_PAD || (model === 'nafnet' && tile !== LAB_TILE)) {
    throw new Error(`${model}: unsupported tile size ${tile}`)
  }
  const session = await getSession(model, backend)
  const out = new Uint8ClampedArray(rgba.length)
  const xs = labTileStarts(width, tile)
  const ys = labTileStarts(height, tile)
  const total = xs.length * ys.length
  const plane = tile * tile
  const input = new Float32Array(3 * plane)
  const started = performance.now()
  let done = 0
  for (const ty of ys) {
    for (const tx of xs) {
      // Tiles past a small image's edge repeat its last row or column.
      for (let y = 0; y < tile; y++) {
        const sy = Math.min(height - 1, ty + y)
        for (let x = 0; x < tile; x++) {
          const sx = Math.min(width - 1, tx + x)
          const i = (sy * width + sx) * 4
          const o = y * tile + x
          input[o] = rgba[i]! / 255
          input[plane + o] = rgba[i + 1]! / 255
          input[2 * plane + o] = rgba[i + 2]! / 255
        }
      }
      const feeds = {
        [spec.input]: new ort.Tensor('float32', input, [1, 3, tile, tile]),
      }
      trace(model, `ejecutando bloque ${done + 1} de ${total} (${tile} px)`)
      const results = await session.run(feeds)
      const result = results[spec.output]!
      trace(model, `leyendo el resultado del bloque ${done + 1}`)
      const values = (await result.getData()) as Float32Array
      // Keep the tile's middle; at the image's own edges, keep the tile's edge too.
      // Neighbours start TILE − 2·PAD apart, so the kept parts meet without a gap.
      const x0 = tx === 0 ? 0 : LAB_PAD
      const y0 = ty === 0 ? 0 : LAB_PAD
      const x1 = (tx + tile >= width ? width : tx + tile - LAB_PAD) - tx
      const y1 = (ty + tile >= height ? height : ty + tile - LAB_PAD) - ty
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const o = y * tile + x
          const i = ((ty + y) * width + tx + x) * 4
          out[i] = values[o]! * 255
          out[i + 1] = values[plane + o]! * 255
          out[i + 2] = values[2 * plane + o]! * 255
          out[i + 3] = rgba[i + 3]!
        }
      }
      result.dispose()
      done += 1
      post({ kind: 'step', id, done, total })
    }
  }
  return {
    data: out,
    ms: Math.round(performance.now() - started),
    tiles: total,
  }
}

self.onmessage = async (event: MessageEvent<LabRequest>) => {
  const request = event.data
  try {
    if (request.kind === 'load') {
      await getSession(request.model, request.backend)
      return
    }
    const { data, ms, tiles } = await denoise(
      request.id,
      request.model,
      request.backend,
      request.rgba,
      request.width,
      request.height,
      request.tile ?? LAB_TILE,
    )
    trace(request.model, 'enviando el resultado a la página')
    post(
      {
        kind: 'result',
        id: request.id,
        model: request.model,
        backend: request.backend,
        data,
        ms,
        tiles,
      },
      [data.buffer],
    )
  } catch (err) {
    post({
      kind: 'error',
      id: request.kind === 'run' ? request.id : null,
      model: request.model,
      message: err instanceof Error ? err.message : String(err),
    })
  }
}
