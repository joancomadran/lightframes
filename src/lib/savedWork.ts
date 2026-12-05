import type { KeyValueStore } from './starNudge'

/**
 * Local bookkeeping for the continue card, the one-time save notice, and the
 * post-export install card. Counts and timestamps only. No ids, no file names.
 */

export const SAVED_NOTICE_KEY = 'lightframes:saved-notice'
export const INSTALL_NUDGE_KEY = 'lightframes:install-nudge'

/** Hide the install card for this long after Not now. */
export const INSTALL_DISMISS_MS = 30 * 24 * 60 * 60 * 1000

/** The card appears once this many photo exports have succeeded on the device. */
export const INSTALL_EXPORTS_BEFORE_PROMPT = 2

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

export type InstallNudgeState = {
  exports: number
  /** Epoch ms when the card was dismissed. Absent until then. */
  dismissedAt?: number
}

export type SavedLang = 'en' | 'es'

const noticeListeners = new Set<() => void>()
const installListeners = new Set<() => void>()

export type SavedNoticeState = { open: boolean; photos: boolean }

const SAVED_NOTICE_CLOSED: SavedNoticeState = { open: false, photos: false }

let noticeOpen = false
let noticePhotos = false
let noticeSnapshot: SavedNoticeState = SAVED_NOTICE_CLOSED
let installSnapshot: InstallNudgeState = { exports: 0 }

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function notifyNotice(): void {
  noticeSnapshot = { open: noticeOpen, photos: noticePhotos }
  for (const listener of noticeListeners) {
    try {
      listener()
    } catch {
      // A subscriber must not block the save that asked for the notice.
    }
  }
}

function notifyInstall(): void {
  for (const listener of installListeners) {
    try {
      listener()
    } catch {
      // A subscriber must not block the export that just finished.
    }
  }
}

export function subscribeSavedNotice(listener: () => void): () => void {
  noticeListeners.add(listener)
  return () => noticeListeners.delete(listener)
}

export function savedNoticeSnapshot(): SavedNoticeState {
  return noticeSnapshot
}

export function savedNoticeClosed(): SavedNoticeState {
  return SAVED_NOTICE_CLOSED
}

/**
 * One-time notice state. A later save that really stored photos can upgrade
 * the line while it is still open. A recorded notice stays closed.
 */
export function reduceSavedNotice(
  current: SavedNoticeState & { recorded: boolean },
  photos: boolean,
): SavedNoticeState | null {
  if (current.recorded) return null
  if (!current.open) return { open: true, photos }
  if (photos && !current.photos) return { open: true, photos: true }
  return null
}

export function savedNoticeRecorded(store: KeyValueStore | null = browserStore()): boolean {
  try {
    return store?.getItem(SAVED_NOTICE_KEY) === '1'
  } catch {
    return false
  }
}

/** Remember that the notice was actually painted, so a later visit stays quiet. */
export function markSavedNoticeShown(store: KeyValueStore | null = browserStore()): void {
  try {
    store?.setItem(SAVED_NOTICE_KEY, '1')
  } catch {
    // Storage blocked: this visit still showed it. The next save can try again.
  }
}

export function dismissSavedNotice(store: KeyValueStore | null = browserStore()): void {
  noticeOpen = false
  noticePhotos = false
  markSavedNoticeShown(store)
  notifyNotice()
}

/**
 * Ask for the one-time notice. `photos` is true only after a session snapshot
 * that stored the photos succeeded. No-op once the notice has been recorded.
 * A private store in a test does not flip the live editor's card.
 */
export function requestSavedNotice(
  options: { photos?: boolean; store?: KeyValueStore | null } = {},
): boolean {
  const store = options.store === undefined ? browserStore() : options.store
  const next = reduceSavedNotice(
    { open: noticeOpen, photos: noticePhotos, recorded: savedNoticeRecorded(store) },
    options.photos === true,
  )
  if (!next) return false
  if (store !== browserStore()) return true
  noticeOpen = next.open
  noticePhotos = next.photos
  notifyNotice()
  return true
}

export function relativeEdited(updatedAt: string, now: number, lang: SavedLang): string {
  const then = Date.parse(updatedAt)
  if (!Number.isFinite(then) || !Number.isFinite(now)) {
    return lang === 'es' ? 'editado antes' : 'edited earlier'
  }
  const delta = Math.max(0, now - then)
  if (delta < MINUTE_MS) return lang === 'es' ? 'hace un momento' : 'just now'
  if (delta < HOUR_MS) {
    const minutes = Math.floor(delta / MINUTE_MS)
    return lang === 'es' ? `hace ${minutes} min` : `${minutes} min ago`
  }
  if (delta < DAY_MS) {
    const hours = Math.floor(delta / HOUR_MS)
    if (lang === 'es') return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  const days = Math.floor(delta / DAY_MS)
  if (days === 1) return lang === 'es' ? 'ayer' : 'yesterday'
  return lang === 'es' ? `hace ${days} días` : `${days} days ago`
}

/**
 * Safari and every browser on iOS can wipe site storage after 7 days away,
 * unless the site is installed. Other browsers are left alone.
 */
export function clientMayEvictSiteData(input: {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean
}): boolean {
  if (input.standalone) return false
  const ua = input.userAgent || ''
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && input.maxTouchPoints > 1)
  if (ios) return true
  return /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua)
}

export function readClientEvictionRisk(): boolean {
  try {
    if (typeof navigator === 'undefined') return false
    const touch = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0
    let standalone = false
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        standalone = window.matchMedia('(display-mode: standalone)').matches
      }
    } catch {
      standalone = false
    }
    if ((navigator as Navigator & { standalone?: boolean }).standalone === true) standalone = true
    return clientMayEvictSiteData({
      userAgent: navigator.userAgent,
      maxTouchPoints: touch,
      standalone,
    })
  } catch {
    return false
  }
}

function emptyNudge(): InstallNudgeState {
  return { exports: 0 }
}

export function readInstallNudge(store: KeyValueStore | null = browserStore()): InstallNudgeState {
  try {
    if (!store) return emptyNudge()
    const raw = store.getItem(INSTALL_NUDGE_KEY)
    if (!raw) return emptyNudge()
    const parsed = JSON.parse(raw) as { exports?: unknown; dismissedAt?: unknown }
    const exports =
      typeof parsed.exports === 'number' && Number.isFinite(parsed.exports) && parsed.exports > 0
        ? Math.floor(parsed.exports)
        : 0
    const state: InstallNudgeState = { exports }
    if (typeof parsed.dismissedAt === 'number' && Number.isFinite(parsed.dismissedAt)) {
      state.dismissedAt = parsed.dismissedAt
    }
    return state
  } catch {
    return emptyNudge()
  }
}

function writeInstallNudge(store: KeyValueStore | null, state: InstallNudgeState): void {
  try {
    if (!store) return
    const payload: InstallNudgeState = { exports: state.exports }
    if (typeof state.dismissedAt === 'number') payload.dismissedAt = state.dismissedAt
    store.setItem(INSTALL_NUDGE_KEY, JSON.stringify(payload))
  } catch {
    // The export still counts for this page via the returned state.
  }
}

function publishInstall(store: KeyValueStore | null, state: InstallNudgeState): void {
  if (store !== browserStore()) return
  installSnapshot =
    installSnapshot.exports === state.exports && installSnapshot.dismissedAt === state.dismissedAt
      ? installSnapshot
      : { exports: state.exports, ...(state.dismissedAt !== undefined ? { dismissedAt: state.dismissedAt } : {}) }
  notifyInstall()
}

export function subscribeInstallNudge(listener: () => void): () => void {
  installListeners.add(listener)
  return () => installListeners.delete(listener)
}

export function installNudgeSnapshot(): InstallNudgeState {
  const next = readInstallNudge()
  if (next.exports !== installSnapshot.exports || next.dismissedAt !== installSnapshot.dismissedAt) {
    installSnapshot = next
  }
  return installSnapshot
}

/** Count one successful photo export. Does not touch the star-nudge record. */
export function noteExportForInstall(store: KeyValueStore | null = browserStore()): InstallNudgeState {
  const current = readInstallNudge(store)
  const next: InstallNudgeState = { exports: current.exports + 1 }
  if (current.dismissedAt !== undefined) next.dismissedAt = current.dismissedAt
  writeInstallNudge(store, next)
  publishInstall(store, next)
  return next
}

export function dismissInstallNudge(store: KeyValueStore | null = browserStore(), now = Date.now()): InstallNudgeState {
  const current = readInstallNudge(store)
  const next: InstallNudgeState = { exports: current.exports, dismissedAt: now }
  writeInstallNudge(store, next)
  publishInstall(store, next)
  return next
}

export function shouldOfferInstall(
  state: InstallNudgeState,
  opts: { now: number; supported: boolean; standalone: boolean },
): boolean {
  if (!opts.supported || opts.standalone) return false
  if (!Number.isFinite(state.exports) || state.exports < INSTALL_EXPORTS_BEFORE_PROMPT) return false
  if (state.dismissedAt === undefined) return true
  if (!Number.isFinite(state.dismissedAt) || !Number.isFinite(opts.now)) return false
  return opts.now - state.dismissedAt >= INSTALL_DISMISS_MS
}

/** Same rule, using the clock outside the component render. */
export function shouldOfferInstallNow(
  state: InstallNudgeState,
  opts: { supported: boolean; standalone: boolean },
): boolean {
  return shouldOfferInstall(state, { ...opts, now: Date.now() })
}
