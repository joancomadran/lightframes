/** Baked in by the production build. `dev` while `astro dev` is running. */
export const BUILD_ID: string =
  typeof __LIGHTFRAMES_BUILD_ID__ === 'string' && __LIGHTFRAMES_BUILD_ID__ ? __LIGHTFRAMES_BUILD_ID__ : 'dev'

const VERSION_PATH = '/version.json'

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

/** A non-empty id from version.json that is not the id this page was built with. */
export function remoteBuildIsNewer(localId: string, remoteId: unknown): boolean {
  return typeof remoteId === 'string' && remoteId.length > 0 && localId.length > 0 && remoteId !== localId
}

export function readVersionId(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('id' in body)) return null
  const id = (body as { id?: unknown }).id
  return typeof id === 'string' && id.length > 0 ? id : null
}

const CHECK_MS = 10 * 60 * 1000

/**
 * Compare this page's build id with `/version.json` on the same origin.
 * Checks on load, when the tab is focused, and every few minutes.
 */
export function startUpdateWatch(onUpdate: () => void): () => void {
  if (typeof window === 'undefined' || BUILD_ID === 'dev') return () => {}
  let stopped = false
  let found = false

  const check = async () => {
    if (stopped || found) return
    const url = versionUrlForPage(window.location.href)
    if (!url) return
    try {
      const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'error' })
      if (!response.ok) return
      const reported = new URL(response.url, window.location.origin)
      if (reported.origin !== window.location.origin) return
      const id = readVersionId(await response.json())
      if (!remoteBuildIsNewer(BUILD_ID, id)) return
      found = true
      onUpdate()
    } catch {
      // Offline, or the file is not on this deploy yet. Try again later.
    }
  }

  const onFocus = () => void check()
  const onVisible = () => {
    if (document.visibilityState === 'visible') void check()
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisible)
  const timer = window.setInterval(() => void check(), CHECK_MS)
  void check()

  return () => {
    stopped = true
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisible)
    window.clearInterval(timer)
  }
}
