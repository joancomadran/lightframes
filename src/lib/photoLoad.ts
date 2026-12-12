import { coarsePhotoLoadReason, fileExtension, trackPhotoLoadFailed, type PhotoLoadFailReason } from './analytics'

/**
 * One decode per file, and one `photo_load_failed` for that file per page load.
 *
 * A drop reader that repeats the same entry, a preview effect that re-runs,
 * or a restored session must not start another decoder. Opening a file again
 * may decode it again, but the failure event stays on the first rejection.
 * `allowAnotherPhotoLoadAttempt` used to forget that rejection entirely, so a
 * later automatic load of the same file emitted `decode_error` again.
 */

type LoadableFile = {
  name: string
  size: number
  webkitRelativePath?: string
}

/** Successful decodes kept in memory. Failures are kept separately so they are not the first thing evicted. */
export const DECODED_OBJECT_URL_CAP = 24

type UrlEntry = { promise: Promise<HTMLImageElement>; sticky: boolean }

const failures = new Map<string, unknown>()
/** Files that already emitted `photo_load_failed` this page load. Not cleared by a retry. */
const reported = new Set<string>()
const inflight = new Map<string, Promise<unknown>>()
const objectUrls = new Map<string, UrlEntry>()

/**
 * While a batch is open, identical failures are queued and emitted once per
 * extension and reason when the batch finishes. A later batch of the same
 * files does not emit again (`reported` survives `allowAnotherPhotoLoadAttempt`).
 */
let batchDepth = 0
const batchQueue: { name: string; reason: PhotoLoadFailReason }[] = []

function flushPhotoLoadBatch(): void {
  const groups = new Map<string, { name: string; reason: PhotoLoadFailReason; count: number }>()
  for (const item of batchQueue) {
    const key = `${fileExtension(item.name)}\0${item.reason}`
    const group = groups.get(key)
    if (group) group.count += 1
    else groups.set(key, { name: item.name, reason: item.reason, count: 1 })
  }
  batchQueue.length = 0
  for (const group of groups.values()) {
    trackPhotoLoadFailed(group.name, group.reason, group.count)
  }
}

/** Group `photo_load_failed` for every decode this callback starts. Nested calls flush once. */
export async function coalescePhotoLoadFailures<T>(run: () => Promise<T>): Promise<T> {
  batchDepth += 1
  try {
    return await run()
  } finally {
    batchDepth -= 1
    if (batchDepth === 0) flushPhotoLoadBatch()
  }
}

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

/** Forget failures so a button, drop, or file dialog can try those photos again. The failure event is not repeated. */
export function allowAnotherPhotoLoadAttempt(): void {
  failures.clear()
}

/** Drop a decoded object URL, including a revoked one, so the cache does not keep it. */
export function releaseDecodedObjectUrl(url: string): void {
  objectUrls.delete(url)
}

/** @internal */
export function decodedObjectUrlCount(): number {
  return objectUrls.size
}

function evictObjectUrls(): void {
  const loose: string[] = []
  const sticky: string[] = []
  for (const [url, entry] of objectUrls) {
    if (entry.sticky) sticky.push(url)
    else loose.push(url)
  }
  while (loose.length > DECODED_OBJECT_URL_CAP) {
    const url = loose.shift()
    if (url !== undefined) objectUrls.delete(url)
  }
  while (sticky.length > DECODED_OBJECT_URL_CAP) {
    const url = sticky.shift()
    if (url !== undefined) objectUrls.delete(url)
  }
}

/** @internal Remembers a decode without constructing an image. */
export function rememberDecodedObjectUrl(url: string, promise: Promise<HTMLImageElement>): Promise<HTMLImageElement> {
  const existing = objectUrls.get(url)
  if (existing) return existing.promise
  const entry: UrlEntry = { promise, sticky: true }
  promise.then(
    () => {
      entry.sticky = false
      evictObjectUrls()
    },
    () => {
      entry.sticky = true
    },
  )
  objectUrls.set(url, entry)
  evictObjectUrls()
  return promise
}

/** @internal */
export function resetPhotoLoadForTests(): void {
  failures.clear()
  reported.clear()
  inflight.clear()
  objectUrls.clear()
  batchDepth = 0
  batchQueue.length = 0
}

/**
 * Run `decode` once for this file. A repeat, including one that arrives while
 * the first decode is still running, shares that result and does not emit again.
 */
export function loadPhotoOnce<T>(file: LoadableFile, decode: () => Promise<T>): Promise<T> {
  const key = photoLoadKey(file)
  if (failures.has(key)) return Promise.reject(failures.get(key))
  const running = inflight.get(key)
  if (running) return running as Promise<T>

  const job = decode().then(
    (value) => value,
    (error: unknown) => {
      failures.set(key, error)
      if (!reported.has(key)) {
        reported.add(key)
        const reason = coarsePhotoLoadReason(error)
        if (batchDepth > 0) batchQueue.push({ name: file.name, reason })
        else trackPhotoLoadFailed(file.name, reason)
      }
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
 * Decode one object URL once. A rejection stays cached so a preview effect
 * that re-runs does not construct another image. Fulfilled entries are capped.
 */
export function decodeObjectUrl(url: string): Promise<HTMLImageElement> {
  const existing = objectUrls.get(url)
  if (existing) return existing.promise
  return rememberDecodedObjectUrl(url, decodeImageElement(url))
}
