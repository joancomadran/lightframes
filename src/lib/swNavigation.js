/**
 * Navigation bypass for the generated service worker.
 *
 * The precache stores the editor at its clean URL (`/editor`). A worker installed
 * before that change stored `editor.html` instead. `/version.json` is not precached,
 * so the page can see a newer build while Reload keeps painting the cached shell.
 * That also walks one cached shell per deploy instead of jumping to the live one.
 *
 * This listener is prepended to sw.js so it runs before Workbox. Same-origin
 * navigations go to the network first. The precache is only the offline fallback.
 * `lfv` is not in Workbox's ignored query params, so a Reload URL also misses the
 * precache of a service worker that does not have this listener yet.
 */

export function offlineNavigationCandidates(href) {
  const url = new URL(href)
  url.hash = ''
  url.search = ''
  const candidates = [url.href]
  if (url.pathname.endsWith('/')) {
    const index = new URL(url.href)
    index.pathname += 'index.html'
    candidates.push(index.href)
    if (url.pathname.length > 1) {
      const trimmed = new URL(url.href)
      trimmed.pathname = `${url.pathname.replace(/\/+$/, '')}.html`
      candidates.push(trimmed.href)
    }
  } else if (!url.pathname.endsWith('.html')) {
    const html = new URL(url.href)
    html.pathname += '.html'
    candidates.push(html.href)
  }
  return candidates
}

export async function matchPrecache(requestUrl, cachesImpl) {
  try {
    const names = await cachesImpl.keys()
    const precaches = names.filter((name) => name.includes('-precache-'))
    const candidates = offlineNavigationCandidates(requestUrl)
    for (const name of precaches) {
      const cache = await cachesImpl.open(name)
      for (const candidate of candidates) {
        const hit = await cache.match(candidate, { ignoreSearch: true })
        if (hit) return hit
      }
    }
  } catch {
    // A broken cache should not turn a navigation into a failed install.
  }
  return null
}

export async function networkOrPrecache(request, deps) {
  const fetchImpl = deps.fetchImpl
  // A definite offline (navigator.onLine === false) must not wait on a fetch that
  // never rejects. A failed or slow network still falls through to the precache.
  const online = deps.online !== false
  let network = null
  if (online) {
    try {
      network = await fetchImpl(request.url, {
        cache: 'reload',
        credentials: 'same-origin',
        redirect: 'follow',
      })
    } catch {
      network = null
    }
  }
  if (network && network.ok) return network
  const cached = await matchPrecache(request.url, deps.cachesImpl)
  if (cached) return cached
  if (network) return network
  return fetchImpl(request.url, {
    cache: 'reload',
    credentials: 'same-origin',
    redirect: 'follow',
  })
}

export function installNavigationBypass(scope, deps) {
  const options = deps || {}
  const fetchImpl = options.fetchImpl || fetch
  const cachesImpl = options.cachesImpl || caches
  // Capture so this runs before Workbox's bubble listener and can stop it
  // from answering the same navigation out of the precache.
  scope.addEventListener(
    'fetch',
    (event) => {
      const request = event.request
      if (!request || request.mode !== 'navigate') return
      let url
      try {
        url = new URL(request.url)
      } catch {
        return
      }
      if (!scope.location || url.origin !== scope.location.origin) return
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
      event.respondWith(
        networkOrPrecache(request, {
          fetchImpl,
          cachesImpl,
          online: scope.navigator ? scope.navigator.onLine : true,
        }),
      )
    },
    true,
  )
}

/** Classic script prepended to dist/sw.js. Function declarations, then the install call. */
export function serviceWorkerNavigationSource() {
  return `${offlineNavigationCandidates}\n${matchPrecache}\n${networkOrPrecache}\n${installNavigationBypass}\ninstallNavigationBypass(self);\n`
}
