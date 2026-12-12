import type { KeyValueStore } from './starNudge'

/**
 * Set after the first successful photo export (`export_completed`).
 * A flag only: no count, no date, no identifier.
 */
export const GUIDED_EXPORT_STORAGE_KEY = 'lightframes:exported'

/** Set when the person skips the first-step strip. A flag only, separate from a finished export. */
export const GUIDED_DISMISS_STORAGE_KEY = 'lightframes:guided-dismiss'

/** Built-in looks on the first-step strip: warm film, clean bright, black and white, moody. */
export const GUIDED_LOOK_SLUGS = ['warm-film', 'bright-airy', 'bw', 'moody-forest'] as const

export type GuidedLookSlug = (typeof GUIDED_LOOK_SLUGS)[number]

const listeners = new Set<() => void>()

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function subscribeGuidedExport(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** True once this device has stored a successful export. */
export function hasCompletedFirstExport(store: KeyValueStore | null = browserStore()): boolean {
  try {
    if (!store) return false
    return store.getItem(GUIDED_EXPORT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** True once this device has stored a skip. A blocked store reads as not dismissed. */
export function hasDismissedGuidedStep(store: KeyValueStore | null = browserStore()): boolean {
  try {
    if (!store) return false
    return store.getItem(GUIDED_DISMISS_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** The strip is for people who have not exported and have not skipped it. */
export function shouldShowGuidedStep(store: KeyValueStore | null = browserStore()): boolean {
  return !hasCompletedFirstExport(store) && !hasDismissedGuidedStep(store)
}

/** Call when the skip control is used. Later reads, including after reload, stay hidden. */
export function dismissGuidedStep(store: KeyValueStore | null = browserStore()): void {
  try {
    store?.setItem(GUIDED_DISMISS_STORAGE_KEY, '1')
  } catch {
    // Storage blocked: this visit still hides the strip through the caller. The next load can show it.
  }
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber must not break the skip that just happened.
    }
  }
}

/** Call when `export_completed` fires. Later reads, including after reload, stay hidden. */
export function markGuidedExportDone(store: KeyValueStore | null = browserStore()): void {
  try {
    store?.setItem(GUIDED_EXPORT_STORAGE_KEY, '1')
  } catch {
    // Storage blocked: this export still finishes. The guide can return next load.
  }
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber must not break the export that just finished.
    }
  }
}

export function guidedLookSlug(presetId: string): GuidedLookSlug | null {
  const slug = presetId.startsWith('builtin:') ? presetId.slice('builtin:'.length) : presetId
  return (GUIDED_LOOK_SLUGS as readonly string[]).includes(slug) ? (slug as GuidedLookSlug) : null
}
