import type { DepthModelOption } from 'img-auto-parallax'
import { parallaxModelSpec } from './parallax'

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
