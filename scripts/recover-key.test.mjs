import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { handleRecoverKey, RECOVER_EMAIL_LIMIT, RECOVER_IP_LIMIT } from '../api/_lib/recoverKey.ts'
import { memoryRecoverStore, recoverHash, takeRecoverSlot } from '../api/_lib/recoverStore.ts'
import { CREATOR_PRODUCT_ID } from '../api/_lib/polarWebhook.ts'
import { parseProKey, verifyProKey } from '../src/lib/pro.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

function request(body, ip = '203.0.113.8') {
  return new Request('http://127.0.0.1/api/recover-key', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://127.0.0.1',
      host: '127.0.0.1',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  })
}

test('the recovery limiter allows 3 emails per address per day and 10 requests per IP per hour', async () => {
  const store = memoryRecoverStore(() => 1_000)
  const now = 1_000
  for (let i = 0; i < RECOVER_EMAIL_LIMIT; i++) {
    assert.equal(await takeRecoverSlot(store, 'email', RECOVER_EMAIL_LIMIT, 86_400_000, now), true)
  }
  assert.equal(await takeRecoverSlot(store, 'email', RECOVER_EMAIL_LIMIT, 86_400_000, now), false)
  assert.equal(await takeRecoverSlot(store, 'email', RECOVER_EMAIL_LIMIT, 86_400_000, now + 86_400_000), true)

  for (let i = 0; i < RECOVER_IP_LIMIT; i++) {
    assert.equal(await takeRecoverSlot(store, 'ip', RECOVER_IP_LIMIT, 3_600_000, now), true)
  }
  assert.equal(await takeRecoverSlot(store, 'ip', RECOVER_IP_LIMIT, 3_600_000, now), false)
  assert.equal(await takeRecoverSlot(store, 'ip', RECOVER_IP_LIMIT, 3_600_000, now + 3_600_000), true)
  assert.equal(recoverHash('buyer@example.com').includes('buyer'), false)
})

test('recovery emails a regenerated key and always answers the same way', async () => {
  const { pem, pub } = pair()
  const store = memoryRecoverStore()
  const calls = []
  const env = {
    POLAR_ACCESS_TOKEN: 'polar_oat_test',
    PRO_PRIVATE_KEY: pem,
    RESEND_API_KEY: 're_test',
  }
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init })
    if (String(url).includes('/v1/customers/')) {
      return Response.json({ items: [{ id: 'cus_1', email: 'buyer@example.com' }] })
    }
    if (String(url).includes('/v1/orders/')) {
      return Response.json({ items: [{ id: 'ord_1', status: 'paid', product_id: CREATOR_PRODUCT_ID }] })
    }
    return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 })
  }

  const found = await handleRecoverKey(request({ email: 'Buyer@example.com', language: 'es', company_website: '' }), {
    env,
    store,
    fetchImpl,
  })
  const missing = await handleRecoverKey(request({ email: 'nobody@example.com', language: 'en', company_website: '' }), {
    env,
    store,
    fetchImpl: async (url) => {
      if (String(url).includes('/v1/customers/')) return Response.json({ items: [] })
      throw new Error(`unexpected ${url}`)
    },
  })
  assert.equal(found.status, 200)
  assert.equal(missing.status, 200)
  assert.deepEqual(await found.json(), { ok: true })
  assert.deepEqual(await missing.json(), { ok: true })

  const sent = calls.find((call) => call.url.includes('api.resend.com'))
  assert.ok(sent)
  const payload = JSON.parse(String(sent.init.body))
  assert.equal(payload.from, 'Lightframes <support@lightframes.si>')
  assert.equal(payload.to[0], 'buyer@example.com')
  assert.match(payload.subject, /clave/)
  const key = payload.text.split('\n').find((line) => line.startsWith('LF-CREATOR-'))
  assert.ok(key)
  assert.equal(parseProKey(key)?.payload.p, 'pro')
  assert.equal(await verifyProKey(key, pub), true)
})

test('a fourth recovery email for the same address is not sent, and the answer stays generic', async () => {
  const { pem } = pair()
  const store = memoryRecoverStore()
  let sends = 0
  const env = { POLAR_ACCESS_TOKEN: 'polar_oat_test', PRO_PRIVATE_KEY: pem, RESEND_API_KEY: 're_test' }
  const fetchImpl = async (url) => {
    if (String(url).includes('/v1/customers/')) return Response.json({ items: [{ id: 'cus_1', email: 'buyer@example.com' }] })
    if (String(url).includes('/v1/orders/')) {
      return Response.json({ items: [{ id: 'ord_1', status: 'paid', product_id: CREATOR_PRODUCT_ID }] })
    }
    sends += 1
    return new Response('{}', { status: 200 })
  }
  for (let i = 0; i < 4; i++) {
    const response = await handleRecoverKey(request({ email: 'buyer@example.com', language: 'en' }), { env, store, fetchImpl })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true })
  }
  assert.equal(sends, 3)
})

test('an invalid email is rejected and a filled honeypot sends nothing', async () => {
  const store = memoryRecoverStore()
  const env = { POLAR_ACCESS_TOKEN: 'polar_oat_test', PRO_PRIVATE_KEY: 'unused', RESEND_API_KEY: 're_test' }
  const bad = await handleRecoverKey(request({ email: 'not-an-email', language: 'en' }), {
    env,
    store,
    fetchImpl: async () => {
      throw new Error('no lookup')
    },
  })
  assert.equal(bad.status, 400)

  const trap = await handleRecoverKey(request({ email: 'buyer@example.com', company_website: 'https://spam.test' }), {
    env,
    store,
    fetchImpl: async () => {
      throw new Error('no lookup')
    },
  })
  assert.equal(trap.status, 200)
  assert.deepEqual(await trap.json(), { ok: true })
})

test('a missing Polar token still returns the generic recovery answer', async () => {
  const response = await handleRecoverKey(request({ email: 'buyer@example.com', language: 'es' }), {
    env: { PRO_PRIVATE_KEY: 'unused', RESEND_API_KEY: 're_test' },
    store: memoryRecoverStore(),
    fetchImpl: async () => {
      throw new Error('no lookup')
    },
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
})
