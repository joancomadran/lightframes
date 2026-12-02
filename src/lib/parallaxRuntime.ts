import type { DepthModelOption } from 'img-auto-parallax'
import { modelHashForUrl, parallaxModelSpec, sha256Hex } from './parallax'

/** Cache name and header used by img-auto-parallax when `cacheModel` is `cache-api`. */
const LIBRARY_CACHE = 'img-auto-parallax'
const LIBRARY_URL_HEADER = 'x-img-auto-parallax-url'

let fetchVerified = false

/**
 * The library downloads the model itself and then stores the bytes in the Cache
 * API. Check the pinned SHA-256 on that fetch, and again when a cached copy is
 * read, before those bytes are handed to ONNX Runtime. A mismatch looks like a
 * failed download, so the studio shows its fallback and does not start a session.
 */
export function installVerifiedModelFetch(): void {
  if (fetchVerified || typeof globalThis.fetch !== 'function') return
  fetchVerified = true
  const nativeFetch = globalThis.fetch.bind(globalThis)
  globalThis.fetch = async (input, init) => {
    const href = input instanceof Request ? input.url : String(input)
    const expected = modelHashForUrl(href)
    if (!expected) return nativeFetch(input, init)
    const response = await nativeFetch(input, init)
    if (!response.ok) return response
    const bytes = new Uint8Array(await response.arrayBuffer())
    if ((await sha256Hex(bytes)) !== expected) {
      return new Response(null, { status: 422, statusText: 'Model hash mismatch' })
    }
    return new Response(bytes, { status: 200, statusText: response.statusText, headers: response.headers })
  }

  if (typeof caches === 'undefined' || typeof caches.open !== 'function') return
  const nativeOpen = caches.open.bind(caches)
  caches.open = async (name: string) => {
    const cache = await nativeOpen(name)
    if (name !== LIBRARY_CACHE) return cache
    return new Proxy(cache, {
      get(target, prop, receiver) {
        if (prop === 'match') {
          return async (request: RequestInfo | URL, options?: CacheQueryOptions) => {
            const stored = await target.match(request, options)
            if (!stored) return stored
            const source = stored.headers.get(LIBRARY_URL_HEADER)
            const expected = source ? modelHashForUrl(source) : null
            const bytes = await stored.clone().arrayBuffer()
            if (!expected || (await sha256Hex(bytes)) !== expected) {
              await target.delete(request).catch(() => undefined)
              return undefined
            }
            return stored
          }
        }
        const value = Reflect.get(target, prop, receiver)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }
}

/**
 * Lazy loader for img-auto-parallax. Import this module only from the 3D
 * studio, and only after a photo is open, so the library stays out of the
 * first editor bundle.
 */

type ParallaxLib = typeof import('img-auto-parallax')

const progressListeners = new Set<(loaded: number, total?: number) => void>()

let libraryPromise: Promise<ParallaxLib> | null = null

export function onParallaxProgress(listener: (loaded: number, total?: number) => void): () => void {
  progressListeners.add(listener)
  return () => progressListeners.delete(listener)
}

export function loadParallaxLibrary(): Promise<ParallaxLib> {
  if (!libraryPromise) {
    libraryPromise = (async () => {
      installVerifiedModelFetch()
      const lib = await import('img-auto-parallax')
      const model = parallaxModelSpec() as DepthModelOption
      lib.configure({
        model,
        cacheModel: 'cache-api',
        cacheDepthMap: false,
        onProgress: (progress) => {
          for (const listener of progressListeners) listener(progress.loaded, progress.total)
        },
      })
      lib.defineImgAutoParallax()
      return lib
    })()
    libraryPromise.catch(() => {
      libraryPromise = null
    })
  }
  return libraryPromise
}

/** Download the same-origin model and start a WebGPU session. Rejects when it cannot. */
export async function ensureParallaxReady(): Promise<ParallaxLib> {
  const lib = await loadParallaxLibrary()
  const ok = await lib.isSupported(parallaxModelSpec() as DepthModelOption)
  if (!ok) throw new Error('The depth model could not start on this device.')
  return lib
}
