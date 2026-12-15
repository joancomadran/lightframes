import test from 'node:test'
import assert from 'node:assert/strict'
import {
  UPDATE_BUST_PARAM,
  UPDATE_RESUME_KEY,
  RELOAD_TARGET_KEY,
  cacheBustUrl,
  consumeUpdateResume,
  readRemoteBuild,
  clearReloadTarget,
  readReloadTarget,
  readVersionId,
  rememberReloadTarget,
  remoteBuildIsNewer,
  shouldOfferUpdate,
  urlWithoutUpdateBust,
  versionRequestUrl,
  versionUrlForPage,
  shouldCheckForUpdate,
  UPDATE_CHECK_MS,
} from '../src/lib/appUpdate.ts'

test('the version file is read from the page origin only', () => {
  assert.equal(versionUrlForPage('https://www.lightframes.si/editor'), 'https://www.lightframes.si/version.json')
  assert.equal(versionUrlForPage('https://www.lightframes.si/es/editor?look=film'), 'https://www.lightframes.si/version.json')
  assert.equal(versionUrlForPage('http://127.0.0.1:4321/editor'), 'http://127.0.0.1:4321/version.json')
  assert.equal(versionUrlForPage('not a url'), null)
})

test('a different build id is a newer deploy, and empty ids are ignored', () => {
  assert.equal(remoteBuildIsNewer('abc', 'def'), true)
  assert.equal(remoteBuildIsNewer('abc', 'abc'), false)
  assert.equal(remoteBuildIsNewer('abc', ''), false)
  assert.equal(remoteBuildIsNewer('abc', 12), false)
  assert.equal(remoteBuildIsNewer('', 'def'), false)
  assert.equal(readVersionId({ id: 'def' }), 'def')
  assert.equal(readVersionId({ id: '' }), null)
  assert.equal(readVersionId(null), null)
  assert.equal(readVersionId({ name: 'def' }), null)
})

test('the version request stays on the page origin and skips a cached body', () => {
  const requestUrl = versionRequestUrl('https://www.lightframes.si/editor?look=film', 1000)
  assert.ok(requestUrl)
  const target = new URL(requestUrl)
  assert.equal(target.origin, 'https://www.lightframes.si')
  assert.equal(target.pathname, '/version.json')
  assert.equal(target.searchParams.get('t'), (1000).toString(36))
  assert.equal(versionRequestUrl('not a url'), null)
})

test('reload jumps to the latest id and does not nag for that same target again', () => {
  assert.equal(shouldOfferUpdate('build-a', 'build-c', null), true)
  assert.equal(shouldOfferUpdate('build-a', 'build-c', 'build-b'), true)
  assert.equal(shouldOfferUpdate('build-a', 'build-c', 'build-c'), false)
  assert.equal(shouldOfferUpdate('build-c', 'build-c', 'build-c'), false)
  assert.equal(shouldOfferUpdate('build-c', 'build-d', 'build-c'), true)
  assert.equal(shouldOfferUpdate('build-a', '', null), false)

  const storage = memoryStorage()
  rememberReloadTarget(storage, 'build-c')
  assert.equal(readReloadTarget(storage), 'build-c')
  assert.equal(storage.getItem(RELOAD_TARGET_KEY), 'build-c')
  clearReloadTarget(storage)
  assert.equal(readReloadTarget(storage), null)
  rememberReloadTarget(storage, '')
  assert.equal(readReloadTarget(storage), null)
  assert.equal(readReloadTarget(null), null)
})

test('the reload url misses the precache and can be removed again', () => {
  assert.equal(/^utm_/.test(UPDATE_BUST_PARAM), false)
  assert.equal(/^fbclid$/.test(UPDATE_BUST_PARAM), false)
  assert.equal(
    cacheBustUrl('https://www.lightframes.si/es/editor?look=film#crop', 'build-c'),
    'https://www.lightframes.si/es/editor?look=film&lfv=build-c#crop',
  )
  assert.equal(
    cacheBustUrl('https://www.lightframes.si/editor?lfv=build-b', 'build-c'),
    'https://www.lightframes.si/editor?lfv=build-c',
  )
  assert.equal(cacheBustUrl('https://www.lightframes.si/editor', ''), null)
  assert.equal(cacheBustUrl('not a url', 'build-c'), null)
  assert.equal(
    urlWithoutUpdateBust('https://www.lightframes.si/editor?look=film&lfv=build-c#crop'),
    'https://www.lightframes.si/editor?look=film#crop',
  )
  assert.equal(urlWithoutUpdateBust('https://www.lightframes.si/editor?look=film'), null)
  assert.equal(urlWithoutUpdateBust('not a url'), null)
})

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  }
}

test('the remote build carries its readable version when the deploy has one', () => {
  assert.deepEqual(readRemoteBuild({ id: 'b2', version: '2026.12.12 · 3d0165a' }), {
    id: 'b2',
    version: '2026.12.12 · 3d0165a',
  })
  // Deploys from before version.json had a version still offer the update.
  assert.deepEqual(readRemoteBuild({ id: 'b2' }), { id: 'b2', version: null })
  assert.deepEqual(readRemoteBuild({ id: 'b2', version: '' }), { id: 'b2', version: null })
  assert.deepEqual(readRemoteBuild({ id: 'b2', version: 7 }), { id: 'b2', version: null })
  assert.equal(readRemoteBuild({ version: '2026.12.12' }), null)
  assert.equal(readRemoteBuild(null), null)
})

test('version checks on load, and a return waits out the gap', () => {
  assert.equal(UPDATE_CHECK_MS, 30 * 60 * 1000)
  assert.equal(shouldCheckForUpdate(1_000, 1_000, 'load'), true)
  assert.equal(shouldCheckForUpdate(1_000, 1_500, 'return'), false)
  assert.equal(shouldCheckForUpdate(1_000, 1_000 + UPDATE_CHECK_MS - 1, 'return'), false)
  assert.equal(shouldCheckForUpdate(1_000, 1_000 + UPDATE_CHECK_MS, 'return'), true)
})

test('the resume flag left by Reload is read once', () => {
  const map = new Map()
  const storage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  }
  assert.equal(consumeUpdateResume(storage), false)
  storage.setItem(UPDATE_RESUME_KEY, '1')
  assert.equal(consumeUpdateResume(storage), true)
  assert.equal(consumeUpdateResume(storage), false)
  assert.equal(consumeUpdateResume(null), false)
  const broken = {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {},
    removeItem: () => {},
  }
  assert.equal(consumeUpdateResume(broken), false)
})
