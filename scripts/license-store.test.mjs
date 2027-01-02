import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { issueCreatorKey, issueFilmPackKey } from '../api/_lib/creatorKey.ts'
import {
  activateLicense,
  deactivatePro,
  hasFilmPack,
  hasPack,
  isPro,
  resetProForTests,
  restoreLicenses,
  setProPublicKeyForTests,
} from '../src/lib/pro.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value))
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

test('a Film Pack key does not overwrite a stored Creator key', async () => {
  const storage = memoryStorage()
  globalThis.localStorage = storage
  const { pub, pem } = pair()
  setProPublicKeyForTests(pub)
  resetProForTests()
  const creator = issueCreatorKey(pem)
  const film = issueFilmPackKey(pem, { now: Date.UTC(2027, 0, 2), orderId: 'ord_film_keep' })
  assert.equal(await activateLicense(creator), 'pro')
  assert.equal(isPro(), true)
  assert.equal(await activateLicense(film), 'film')
  assert.equal(isPro(), true)
  assert.equal(hasFilmPack(), true)
  assert.equal(hasPack('future-pack'), true)
  const blob = JSON.parse(storage.getItem('lightframes-licenses'))
  assert.equal(blob.keys.length, 2)
  assert.ok(blob.keys.includes(creator.replace(/\s+/g, '')))
  assert.ok(blob.keys.includes(film.replace(/\s+/g, '')))
  assert.equal(storage.getItem('lightframes-pro-key'), creator.replace(/\s+/g, ''))
  setProPublicKeyForTests(null)
})

test('legacy single-slot Creator key migrates into the multi-key record', async () => {
  const storage = memoryStorage()
  globalThis.localStorage = storage
  const { pub, pem } = pair()
  setProPublicKeyForTests(pub)
  resetProForTests()
  const creator = issueCreatorKey(pem)
  storage.setItem('lightframes-pro-key', creator)
  await restoreLicenses()
  assert.equal(isPro(), true)
  assert.equal(hasPack('film'), true)
  const blob = JSON.parse(storage.getItem('lightframes-licenses'))
  assert.deepEqual(blob.keys, [creator.replace(/\s+/g, '')])
  setProPublicKeyForTests(null)
})

test('removing Creator keeps a Film Pack key that was stored beside it', async () => {
  const storage = memoryStorage()
  globalThis.localStorage = storage
  const { pub, pem } = pair()
  setProPublicKeyForTests(pub)
  resetProForTests()
  const creator = issueCreatorKey(pem)
  const film = issueFilmPackKey(pem, { now: Date.UTC(2027, 0, 2), orderId: 'ord_film_keep2' })
  await activateLicense(creator)
  await activateLicense(film)
  deactivatePro()
  assert.equal(isPro(), false)
  assert.equal(hasFilmPack(), true)
  assert.equal(hasPack('other'), false)
  setProPublicKeyForTests(null)
})
