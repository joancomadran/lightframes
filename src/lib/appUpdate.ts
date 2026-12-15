/** Baked in by the production build. `dev` while `astro dev` is running. */
export const BUILD_ID: string =
  typeof __LIGHTFRAMES_BUILD_ID__ === 'string' && __LIGHTFRAMES_BUILD_ID__ ? __LIGHTFRAMES_BUILD_ID__ : 'dev'

/** Readable version of this build (`2026.12.12 · 3d0165a`). `dev` under `astro dev`. */
export const APP_VERSION: string =
  typeof __LIGHTFRAMES_VERSION__ === 'string' && __LIGHTFRAMES_VERSION__ ? __LIGHTFRAMES_VERSION__ : 'dev'

const VERSION_PATH = '/version.json'

/**
 * Query added by Reload. Workbox's precache ignores `utm_` and `fbclid` only,
 * so this name misses `editor.html` and the request leaves the cache.
 */
export const UPDATE_BUST_PARAM = 'lfv'

/** sessionStorage key for the remote id Reload already navigated toward. */
export const RELOAD_TARGET_KEY = 'lf-update-reload-for'

/** sessionStorage key set by Reload: the page that comes back reopens the saved photos at once. */
export const UPDATE_RESUME_KEY = 'lf-update-resume'

/** A newer deploy, as `/version.json` describes it. `version` is missing on deploys from before it was added. */
export type RemoteBuild = { id: string; version: string | null }

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Same-origin URL of the build marker, or null when the page has no origin. */
export function versionUrlForPage(pageUrl: string): string | null {
  let page: URL
  try {
    page = new URL(pageUrl)
  } catch {
    return null
  }
  if (!page.origin || page.origin === 'null') return null
  const target = new URL(VERSION_PATH, page.origin)
  if (target.origin !== page.origin) return null
  return target.href
}

/** version.json URL that will not reuse a cached body from an older deploy. */
export function versionRequestUrl(pageUrl: string, now = Date.now()): string | null {
  const base = versionUrlForPage(pageUrl)
  if (!base) return null
  const target = new URL(base)
  target.searchParams.set('t', now.toString(36))
  return target.href
}

/** A non-empty id from version.json that is not the id this page was built with. */
export function remoteBuildIsNewer(localId: string, remoteId: unknown): boolean {
  return typeof remoteId === 'string' && remoteId.length > 0 && localId.length > 0 && remoteId !== localId
}

/**
 * Banner gate. A remote id we just reloaded for must not nag again when the
 * shell that came back is still that same comparison (cached HTML, or another
 * deploy that version.json already moved past).
 */
export function shouldOfferUpdate(localId: string, remoteId: unknown, reloadedFor: string | null): boolean {
  return remoteBuildIsNewer(localId, remoteId) && reloadedFor !== remoteId
}

export function readVersionId(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('id' in body)) return null
  const id = (body as { id?: unknown }).id
  return typeof id === 'string' && id.length > 0 ? id : null
}

/** id and readable version from a version.json body, or null without a usable id. */
export function readRemoteBuild(body: unknown): RemoteBuild | null {
  const id = readVersionId(body)
  if (!id) return null
  const version = (body as { version?: unknown }).version
  return { id, version: typeof version === 'string' && version.length > 0 ? version : null }
}

/** Reads and clears the resume flag Reload left, so only the first page after an update resumes. */
export function consumeUpdateResume(storage: KeyValueStore | null = browserStorage()): boolean {
  if (!storage) return false
  try {
    const set = storage.getItem(UPDATE_RESUME_KEY) === '1'
    if (set) storage.removeItem(UPDATE_RESUME_KEY)
    return set
  } catch {
    return false
  }
}

export function readReloadTarget(storage: KeyValueStore | null): string | null {
  if (!storage) return null
  try {
    const value = storage.getItem(RELOAD_TARGET_KEY)
    return typeof value === 'string' && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function rememberReloadTarget(storage: KeyValueStore | null, remoteId: string): void {
  if (!storage || !remoteId) return
  try {
    storage.setItem(RELOAD_TARGET_KEY, remoteId)
  } catch {
    // Private mode and sandboxed frames can reject storage. Reload still proceeds.
  }
}

export function clearReloadTarget(storage: KeyValueStore | null): void {
  if (!storage) return
  try {
    storage.removeItem(RELOAD_TARGET_KEY)
  } catch {
    // Ignore. A later genuine id still differs from a stuck value.
  }
}

/** Same page, with the precache-busting query set to the remote build id. */
export function cacheBustUrl(pageUrl: string, remoteId: string): string | null {
  if (!remoteId) return null
  let page: URL
  try {
    page = new URL(pageUrl)
  } catch {
    return null
  }
  page.searchParams.set(UPDATE_BUST_PARAM, remoteId)
  return page.href
}

/** Page URL with the bust query removed, or null when it was not present. */
export function urlWithoutUpdateBust(pageUrl: string): string | null {
  let page: URL
  try {
    page = new URL(pageUrl)
  } catch {
    return null
  }
  if (!page.searchParams.has(UPDATE_BUST_PARAM)) return null
  page.searchParams.delete(UPDATE_BUST_PARAM)
  return page.href
}

/**
 * How often a tab that stays open asks for `/version.json`, and the shortest gap
 * between checks when the tab is focused or becomes visible again. The page load
 * always checks, so opening the editor still sees a deploy that happened while
 * it was closed. Focus used to check on every switch, which dominated the request count.
 */
export const UPDATE_CHECK_MS = 30 * 60 * 1000

/** `load` always checks. A focus, visibility, or interval check waits out the gap. */
export function shouldCheckForUpdate(lastAttemptAt: number, now: number, reason: 'load' | 'return'): boolean {
  if (reason === 'load') return true
  return now - lastAttemptAt >= UPDATE_CHECK_MS
}

function browserStorage(): KeyValueStore | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** Ask the browser for the latest sw.js. Do not wait: the document must not sit on an intermediate precache. */
function refreshServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .getRegistration()
    .then((registration) => registration?.update())
    .catch(() => {})
}

/**
 * Compare this page's build id with `/version.json` on the same origin.
 * Checks on load, when the tab returns after {@link UPDATE_CHECK_MS}, and on that same interval.
 */
export function startUpdateWatch(onUpdate: (remote: RemoteBuild) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const cleaned = urlWithoutUpdateBust(window.location.href)
  if (cleaned) window.history.replaceState(window.history.state, '', cleaned)
  if (BUILD_ID === 'dev') return () => {}

  let stopped = false
  let found = false
  let lastAttemptAt = 0

  const check = async (reason: 'load' | 'return') => {
    if (stopped || found) return
    const now = Date.now()
    if (!shouldCheckForUpdate(lastAttemptAt, now, reason)) return
    lastAttemptAt = now
    const url = versionRequestUrl(window.location.href)
    if (!url) return
    try {
      const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'error' })
      if (!response.ok) return
      const reported = new URL(response.url, window.location.origin)
      if (reported.origin !== window.location.origin) return
      const remote = readRemoteBuild(await response.json())
      const id = remote?.id ?? null
      if (!remote || !id || !remoteBuildIsNewer(BUILD_ID, id)) {
        if (id && id === BUILD_ID) clearReloadTarget(browserStorage())
        return
      }
      if (!shouldOfferUpdate(BUILD_ID, id, readReloadTarget(browserStorage()))) return
      if (stopped || found) return
      refreshServiceWorker()
      found = true
      onUpdate(remote)
    } catch {
      // Offline, or the file is not on this deploy yet. Try again later.
    }
  }

  const onFocus = () => void check('return')
  const onVisible = () => {
    if (document.visibilityState === 'visible') void check('return')
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisible)
  const timer = window.setInterval(() => void check('return'), UPDATE_CHECK_MS)
  void check('load')

  return () => {
    stopped = true
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisible)
    window.clearInterval(timer)
  }
}

/**
 * Open the latest live document. The `lfv` query misses the precache (including
 * a service worker from before the network-first navigation handler). The remote
 * id is remembered so the page that comes back does not offer that same target again.
 */
export function reloadForUpdate(remoteId: string): void {
  if (typeof window === 'undefined' || !remoteId) return
  const storage = browserStorage()
  rememberReloadTarget(storage, remoteId)
  try {
    storage?.setItem(UPDATE_RESUME_KEY, '1')
  } catch {
    // Without storage the page comes back on the Continue card instead.
  }
  refreshServiceWorker()
  const next = cacheBustUrl(window.location.href, remoteId)
  if (!next) {
    window.location.reload()
    return
  }
  window.location.replace(next)
}
