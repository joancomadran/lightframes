/**
 * RAW preview decodes are expensive. A rejected decode stays keyed by
 * name and size so a new File wrapper (session restore, a re-render) does
 * not start another LibRaw worker. Successes stay on the blob itself and
 * only the last few are kept.
 */

const PREVIEW_CACHE_SIZE = 3
const FAILURE_CAP = 64

const byBlob = new Map<Blob, Promise<unknown>>()
const byKey = new Map<string, Promise<unknown>>()

export function filePreviewKey(file: Blob): string | null {
  if (typeof File !== 'undefined' && file instanceof File) return `${file.name}\0${file.size}`
  return null
}

function evictBlobCache(): void {
  while (byBlob.size > PREVIEW_CACHE_SIZE) {
    const oldest = byBlob.keys().next().value
    if (oldest === undefined) break
    byBlob.delete(oldest)
  }
}

function evictFailures(keep: string | null): void {
  while (byKey.size > FAILURE_CAP) {
    const oldest = byKey.keys().next().value
    if (oldest === undefined || oldest === keep) break
    byKey.delete(oldest)
  }
}

/** Run `decode` once per blob, and once ever for a file name and size that failed. */
export function loadPreviewOnce<T>(file: Blob, decode: () => Promise<T>): Promise<T> {
  const key = filePreviewKey(file)
  if (key) {
    const failedOrRunning = byKey.get(key) as Promise<T> | undefined
    if (failedOrRunning) return failedOrRunning
  }
  const cached = byBlob.get(file) as Promise<T> | undefined
  if (cached) {
    byBlob.delete(file)
    byBlob.set(file, cached)
    return cached
  }

  const pending = decode().then(
    (value) => {
      if (key) byKey.delete(key)
      return value
    },
    (error: unknown) => {
      throw error
    },
  )
  // A caller that forgets to catch, and the retained failure, must not surface as unhandled.
  pending.catch(() => {})
  if (key) {
    byKey.set(key, pending)
    evictFailures(key)
  }
  byBlob.set(file, pending)
  evictBlobCache()
  return pending
}

/** @internal */
export function resetPreviewCacheForTests(): void {
  byBlob.clear()
  byKey.clear()
}
