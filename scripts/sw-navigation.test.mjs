import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {
  installNavigationBypass,
  matchPrecache,
  networkOrPrecache,
  offlineNavigationCandidates,
  serviceWorkerNavigationSource,
} from '../src/lib/swNavigation.js'

const ORIGIN = 'https://www.lightframes.si'

test('offline fallback checks the clean html url and drops the reload query', () => {
  assert.deepEqual(offlineNavigationCandidates(`${ORIGIN}/editor?lfv=build-c`), [
    `${ORIGIN}/editor`,
    `${ORIGIN}/editor.html`,
  ])
  assert.deepEqual(offlineNavigationCandidates(`${ORIGIN}/`), [`${ORIGIN}/`, `${ORIGIN}/index.html`])
  assert.deepEqual(offlineNavigationCandidates(`${ORIGIN}/es/editor/`), [
    `${ORIGIN}/es/editor/`,
    `${ORIGIN}/es/editor/index.html`,
    `${ORIGIN}/es/editor.html`,
  ])
  assert.deepEqual(offlineNavigationCandidates(`${ORIGIN}/editor.html`), [`${ORIGIN}/editor.html`])
})

test('an online navigation returns the live document, not an older precached shell', async () => {
  let cacheReads = 0
  const cachesImpl = {
    keys: async () => {
      cacheReads += 1
      return ['workbox-precache-v2-https://www.lightframes.si/']
    },
    open: async () => ({
      match: async () => new Response('build-b'),
    }),
  }
  const response = await networkOrPrecache(
    { url: `${ORIGIN}/editor?lfv=build-c` },
    {
      fetchImpl: async (url) => {
        assert.equal(url, `${ORIGIN}/editor?lfv=build-c`)
        return new Response('build-c', { status: 200 })
      },
      cachesImpl,
    },
  )
  assert.equal(await response.text(), 'build-c')
  assert.equal(cacheReads, 0)
})

test('several deploys still resolve to the newest network document', async () => {
  const response = await networkOrPrecache(
    { url: `${ORIGIN}/editor` },
    {
      fetchImpl: async () => new Response('build-d', { status: 200 }),
      cachesImpl: precacheOf('build-b'),
    },
  )
  assert.equal(await response.text(), 'build-d')
})

test('offline navigation uses the precache revision and ignores its search', async () => {
  const seen = []
  const cachesImpl = {
    keys: async () => ['samples', 'workbox-precache-v2-https://www.lightframes.si/'],
    open: async (name) => ({
      match: async (url, options) => {
        seen.push({ name, url, ignoreSearch: options.ignoreSearch })
        if (name.includes('-precache-') && url === `${ORIGIN}/editor.html`) {
          return new Response('cached-shell')
        }
        return undefined
      },
    }),
  }
  const response = await networkOrPrecache(
    { url: `${ORIGIN}/editor?lfv=build-c` },
    {
      fetchImpl: async () => {
        throw new Error('offline')
      },
      cachesImpl,
    },
  )
  assert.equal(await response.text(), 'cached-shell')
  assert.equal(seen.some((call) => call.ignoreSearch === true && call.url === `${ORIGIN}/editor.html`), true)
  assert.equal(await (await matchPrecache(`${ORIGIN}/editor?lfv=build-c`, cachesImpl)).text(), 'cached-shell')
})

test('a definite offline skips the network and uses the precache', async () => {
  let fetches = 0
  const response = await networkOrPrecache(
    { url: `${ORIGIN}/editor` },
    {
      online: false,
      fetchImpl: async () => {
        fetches += 1
        return new Response('live')
      },
      cachesImpl: precacheOf('cached-shell'),
    },
  )
  assert.equal(fetches, 0)
  assert.equal(await response.text(), 'cached-shell')
})

test('a server error falls back to the precache, then to the error itself', async () => {
  const cached = await networkOrPrecache(
    { url: `${ORIGIN}/` },
    {
      fetchImpl: async () => new Response('nope', { status: 503 }),
      cachesImpl: precacheOf('index-shell', `${ORIGIN}/index.html`),
    },
  )
  assert.equal(await cached.text(), 'index-shell')

  const error = await networkOrPrecache(
    { url: `${ORIGIN}/missing` },
    {
      fetchImpl: async () => new Response('missing', { status: 404 }),
      cachesImpl: precacheOf('index-shell', `${ORIGIN}/index.html`),
    },
  )
  assert.equal(error.status, 404)
})

test('the prepended worker claims same-origin navigations and leaves other requests alone', async () => {
  const source = serviceWorkerNavigationSource()
  assert.match(source, /installNavigationBypass\(self\);/)
  assert.doesNotMatch(source, /^export /m)

  const listeners = []
  let fetched = ''
  vm.runInNewContext(source, {
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type, fn) => listeners.push({ type, fn }),
    },
    fetch: async (url) => {
      fetched = url
      return new Response('live', { status: 200 })
    },
    caches: {
      keys: async () => {
        throw new Error('cache should not be read')
      },
    },
    URL,
    Response,
  })
  assert.equal(listeners.length, 1)
  assert.equal(listeners[0].type, 'fetch')

  let stopped = false
  let pending = null
  listeners[0].fn({
    request: { mode: 'navigate', url: `${ORIGIN}/editor?lfv=build-d` },
    stopImmediatePropagation: () => {
      stopped = true
    },
    respondWith: (promise) => {
      pending = promise
    },
  })
  assert.equal(stopped, true)
  assert.equal(await (await pending).text(), 'live')
  assert.equal(fetched, `${ORIGIN}/editor?lfv=build-d`)

  const calls = []
  installNavigationBypass(
    {
      location: { origin: ORIGIN },
      addEventListener: (_type, fn) => calls.push(fn),
    },
    { fetchImpl: async () => new Response('x'), cachesImpl: precacheOf('x') },
  )
  let responded = false
  const mark = () => {
    responded = true
  }
  calls[0]({ request: { mode: 'same-origin', url: `${ORIGIN}/sw.js` }, respondWith: mark })
  calls[0]({ request: { mode: 'navigate', url: 'https://example.com/editor' }, respondWith: mark, stopImmediatePropagation: () => {} })
  assert.equal(responded, false)
})

function precacheOf(body, url = `${ORIGIN}/editor.html`) {
  return {
    keys: async () => ['workbox-precache-v2-https://www.lightframes.si/'],
    open: async () => ({
      match: async (candidate) => (candidate === url ? new Response(body) : undefined),
    }),
  }
}