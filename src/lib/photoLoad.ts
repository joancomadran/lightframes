import { coarsePhotoLoadReason, trackPhotoLoadFailed } from './analytics'

/**
 * One decode per file, and one `photo_load_failed` when it fails.
 *
 * A drop reader that repeats the same entry, a preview effect that re-runs,
 * or a restored session must not start another decoder or send the event again.
 * A later explicit open clears the failure so the person can try that file again.
 */

type LoadableFile = {
  name: string
  size: number
  webkitRelativePath?: string
}

const failures = new Map<string, unknown>()
const inflight = new Map<string, Promise<unknown>>()
const objectUrls = new Map<string, Promise<HTMLImageElement>>()

/** Name plus size. `lastModified` is omitted: `new File()` stamps "now", so a retry would look like a new file. */
export function photoLoadKey(file: LoadableFile): string {
  const path = file.webkitRelativePath || file.name || ''
  return `${path}\0${file.size}`
}

export function uniquePhotos<T extends LoadableFile>(files: T[]): T[] {
  const seen = new Set<string>()
  const unique: T[] = []
  for (const file of files) {
    const key = photoLoadKey(file)
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(file)
  }
  return unique
}

/** Forget failures so a button, drop, or file dialog can try those photos again. */
export function allowAnotherPhotoLoadAttempt(): void {
  failures.clear()
}

/** @internal */
export function resetPhotoLoadForTests(): void {
  failures.clear()
  inflight.clear()
  objectUrls.clear()
}

/**
 * Run `decode` once for this file. A repeat — including one that arrives while
 * the first decode is still running — shares that result and does not emit again.
 */
export function loadPhotoOnce<T>(file: LoadableFile, decode: () => Promise<T>): Promise<T> {
  const key = photoLoadKey(file)
  const previous = failures.get(key)
  if (previous !== undefined) return Promise.reject(previous)
  const running = inflight.get(key)
  if (running) return running as Promise<T>

  const job = decode().then(
    (value) => value,
    (error: unknown) => {
      failures.set(key, error)
      trackPhotoLoadFailed(file.name, coarsePhotoLoadReason(error))
      throw error
    },
  )
  inflight.set(key, job)
  // Drop the in-flight slot after it settles. Failures stay in `failures`,
  // so a later call rejects without decoding or emitting again.
  void job.then(
    () => {
      inflight.delete(key)
    },
    () => {
      inflight.delete(key)
    },
  )
  return job
}

function decodeImageElement(url: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  return img.decode().then(
    () => img,
    (error: unknown) => {
      // Browsers reject with an empty EncodingError or a "broken" state.
      // Keep the original error when it already classifies; otherwise name the failure.
      if (coarsePhotoLoadReason(error) === 'unknown') {
        throw new Error('Could not decode image', { cause: error })
      }
      throw error
    },
  )
}

/**
 * Decode one object URL once. The rejected promise stays cached, so a preview
 * effect that re-runs does not construct another image or start another decode.
 */
export function decodeObjectUrl(url: string): Promise<HTMLImageElement> {
  const existing = objectUrls.get(url)
  if (existing) return existing
  const job = decodeImageElement(url)
  objectUrls.set(url, job)
  return job
}
