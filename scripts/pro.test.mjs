import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { issueProKey } from './pro-key.mjs'
import {
  DEFAULT_DENOISE_STRENGTH,
  FREE_DENOISE_EDGE,
  FREE_UPSCALE,
  PRO_PUBLIC_KEY,
  denoiseForExport,
  parseProKey,
  upscaleForExport,
  verifyProKey,
} from '../src/lib/pro.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

test('a key signed by the private half verifies, also with spaces and line breaks', async () => {
  const { pub, pem } = pair()
  const key = issueProKey(pem, Date.UTC(2026, 11, 19))
  assert.equal(await verifyProKey(key, pub), true)
  assert.equal(await verifyProKey(`  ${key.slice(0, 40)}\n${key.slice(40)} `, pub), true)
  assert.deepEqual(Object.keys(parseProKey(key).payload).sort(), ['i', 'p', 't', 'v'])
})

test('new keys start with LF-CREATOR-, and a key with the old LF-PRO- prefix still verifies', async () => {
  const { pub, pem } = pair()
  const key = issueProKey(pem)
  assert.ok(key.startsWith('LF-CREATOR-'))
  assert.equal(await verifyProKey(`LF-PRO-${key.slice('LF-CREATOR-'.length)}`, pub), true)
})

test('a key from another private key, a tampered key or junk does not verify', async () => {
  const { pub } = pair()
  const other = pair()
  const key = issueProKey(other.pem)
  assert.equal(await verifyProKey(key, pub), false)
  const [body, sig] = key.slice('LF-CREATOR-'.length).split('.')
  const forged = Buffer.from(JSON.stringify({ v: 1, p: 'pro', i: 'x', t: 1 })).toString('base64url')
  assert.equal(await verifyProKey(`LF-PRO-${forged}.${sig}`, other.pub), false)
  assert.equal(await verifyProKey(`LF-PRO-${body}.${sig}.x`, other.pub), false)
  for (const junk of ['', 'hello', 'LF-PRO-', 'LF-PRO-abc.def', 'LF-PRO-%%%.$$$', 'LF-CREATOR-', 'LF-CREATOR-abc.def']) {
    assert.equal(await verifyProKey(junk, other.pub), false, junk)
  }
})

test('the shipped public key is a 32-byte Ed25519 key', () => {
  assert.equal(Buffer.from(PRO_PUBLIC_KEY, 'base64url').length, 32)
})

test('without Pro, denoise exports one photo at the free size and strength', () => {
  const full = { denoise: 0.5, maxEdge: 8192, frame: null }
  assert.deepEqual(denoiseForExport(full, false, 1), {
    denoise: DEFAULT_DENOISE_STRENGTH,
    maxEdge: FREE_DENOISE_EDGE,
    limited: ['size', 'strength'],
  })
  assert.deepEqual(denoiseForExport({ ...full, denoise: DEFAULT_DENOISE_STRENGTH, maxEdge: 1600 }, false, 1), {
    denoise: DEFAULT_DENOISE_STRENGTH,
    maxEdge: 1600,
    limited: [],
  })
  assert.deepEqual(denoiseForExport(full, false, 3), { denoise: 0, maxEdge: 8192, limited: ['batch'] })
  // An Instagram frame is under the free size whatever maxEdge says.
  assert.deepEqual(
    denoiseForExport({ denoise: DEFAULT_DENOISE_STRENGTH, maxEdge: 8192, frame: { width: 1080, height: 1350 } }, false, 1).limited,
    [],
  )
})

test('Pro keeps the size, strength and batch asked for; off stays off', () => {
  assert.deepEqual(denoiseForExport({ denoise: 0.4, maxEdge: 8192, frame: null }, true, 5), {
    denoise: 0.4,
    maxEdge: 8192,
    limited: [],
  })
  assert.deepEqual(denoiseForExport({ denoise: 0, maxEdge: 8192, frame: null }, false, 5), {
    denoise: 0,
    maxEdge: 8192,
    limited: [],
  })
})

test('without Creator, AI upscale stops at 2x and skips batches; with it, anything goes', () => {
  assert.equal(FREE_UPSCALE, 2)
  assert.deepEqual(upscaleForExport(2, false, 1), { upscale: 2, limited: [] })
  assert.deepEqual(upscaleForExport(4, false, 1), { upscale: 2, limited: ['upscale4'] })
  assert.deepEqual(upscaleForExport(2, false, 3), { upscale: 1, limited: ['upscaleBatch'] })
  assert.deepEqual(upscaleForExport(4, false, 3), { upscale: 1, limited: ['upscaleBatch'] })
  assert.deepEqual(upscaleForExport(1, false, 3), { upscale: 1, limited: [] })
  assert.deepEqual(upscaleForExport(4, true, 3), { upscale: 4, limited: [] })
})
