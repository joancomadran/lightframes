import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, generateKeyPairSync } from 'node:crypto'
import { issueCreatorKey, normalizePrivateKeyPem } from '../api/_lib/creatorKey.ts'
import {
  CREATOR_PRODUCT_ID,
  handlePolarWebhook,
  polarWebhookKeys,
  verifyPolarWebhook,
} from '../api/_lib/polarWebhook.ts'
import { PRO_PUBLIC_KEY, verifyProKey } from '../src/lib/pro.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

function standardSecret() {
  return `whsec_${Buffer.from('standard-webhooks-secret-bytes!!').toString('base64')}`
}

function signBody(secret, id, timestamp, body, mode = 'standard') {
  const key =
    mode === 'legacy'
      ? Buffer.from(secret, 'utf8')
      : polarWebhookKeys(secret)[0]
  const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')
  return `v1,${digest}`
}

function webhookRequest(body, headers) {
  return new Request('http://127.0.0.1/api/polar/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body,
  })
}

test('a generated Ed25519 key round-trips through verifyProKey', async () => {
  const { pub, pem } = pair()
  const key = issueCreatorKey(pem, { now: Date.UTC(2026, 11, 23) })
  assert.ok(key.startsWith('LF-CREATOR-'))
  assert.equal(await verifyProKey(key, pub), true)
  assert.equal(await verifyProKey(key, PRO_PUBLIC_KEY), false)
})

test('the shipped public key is the production Ed25519 key', () => {
  assert.equal(PRO_PUBLIC_KEY, 'qYFiyJ1ctENNtQjSvO0yQ3qQy2F6rM4UsGnHPtvzQ3I')
  assert.equal(Buffer.from(PRO_PUBLIC_KEY, 'base64url').length, 32)
})

test('escaped single-line PEMs sign the same way as multiline PEMs', async () => {
  const { pub, pem } = pair()
  const escaped = pem.replace(/\n/g, '\\n')
  assert.equal(normalizePrivateKeyPem(escaped).includes('\n'), true)
  const key = issueCreatorKey(escaped, { now: Date.UTC(2026, 11, 23), orderId: 'ord_1' })
  assert.equal(await verifyProKey(key, pub), true)
  const again = issueCreatorKey(pem, { now: Date.UTC(2026, 11, 23), orderId: 'ord_1' })
  assert.equal(again, key)
})

test('Polar webhook signatures accept a fresh Standard Webhooks delivery', () => {
  const secret = standardSecret()
  const body = '{"type":"order.paid"}'
  const id = 'msg_1'
  const timestamp = '1790000000'
  const signature = signBody(secret, id, timestamp, body)
  assert.deepEqual(
    verifyPolarWebhook({
      body,
      id,
      timestamp,
      signature,
      secret,
      nowMs: 1790000000_000,
    }),
    { ok: true },
  )
})

test('Polar webhook signatures also accept the legacy UTF-8 secret key', () => {
  const secret = 'whsec_legacyPolarSecretValue'
  const body = '{"ok":true}'
  const id = 'msg_legacy'
  const timestamp = '1790000000'
  const signature = signBody(secret, id, timestamp, body, 'legacy')
  assert.equal(
    verifyPolarWebhook({
      body,
      id,
      timestamp,
      signature,
      secret,
      nowMs: 1790000000_000,
    }).ok,
    true,
  )
})

test('Polar webhook signatures reject a bad signature, missing headers and an expired timestamp', () => {
  const secret = standardSecret()
  const body = '{"type":"ping"}'
  const id = 'msg_2'
  const timestamp = '1790000000'
  const signature = signBody(secret, id, timestamp, body)
  assert.equal(
    verifyPolarWebhook({
      body,
      id,
      timestamp,
      signature: 'v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      secret,
      nowMs: 1790000000_000,
    }).ok,
    false,
  )
  assert.equal(
    verifyPolarWebhook({
      body,
      id: null,
      timestamp,
      signature,
      secret,
      nowMs: 1790000000_000,
    }).reason,
    'missing',
  )
  assert.equal(
    verifyPolarWebhook({
      body,
      id,
      timestamp,
      signature,
      secret,
      nowMs: 1790000000_000 + 6 * 60 * 1000,
    }).reason,
    'expired',
  )
})

test('order.paid issues a key and sends the Resend email', async () => {
  const { pem, pub } = pair()
  const secret = standardSecret()
  const payload = {
    type: 'order.paid',
    data: {
      id: 'ord_creator_1',
      product_id: CREATOR_PRODUCT_ID,
      customer: { email: 'buyer@example.com' },
    },
  }
  const body = JSON.stringify(payload)
  const id = 'msg_paid'
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = signBody(secret, id, timestamp, body)
  const calls = []
  const response = await handlePolarWebhook(
    webhookRequest(body, {
      'webhook-id': id,
      'webhook-timestamp': timestamp,
      'webhook-signature': signature,
    }),
    {
      env: {
        POLAR_WEBHOOK_SECRET: secret,
        PRO_PRIVATE_KEY: pem,
        RESEND_API_KEY: 're_test',
      },
      fetchImpl: async (url, init) => {
        calls.push({ url, init })
        return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 })
      },
    },
  )
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  const sent = JSON.parse(String(calls[0].init.body))
  assert.equal(sent.from, 'Lightframes <support@lightframes.si>')
  assert.equal(sent.reply_to, 'support@lightframes.si')
  assert.deepEqual(sent.to, ['buyer@example.com'])
  const key = sent.text.split('\n').find((line) => line.startsWith('LF-CREATOR-'))
  assert.ok(key)
  assert.equal(await verifyProKey(key, pub), true)
  assert.match(sent.html, /support@lightframes.si/)
})

test('a valid signature with another event type returns 200 and sends nothing', async () => {
  const secret = standardSecret()
  const body = JSON.stringify({ type: 'checkout.created', data: {} })
  const id = 'msg_other'
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = signBody(secret, id, timestamp, body)
  let called = false
  const response = await handlePolarWebhook(
    webhookRequest(body, {
      'webhook-id': id,
      'webhook-timestamp': timestamp,
      'webhook-signature': signature,
    }),
    {
      env: { POLAR_WEBHOOK_SECRET: secret, PRO_PRIVATE_KEY: 'unused', RESEND_API_KEY: 're_test' },
      fetchImpl: async () => {
        called = true
        return new Response('{}', { status: 200 })
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal(called, false)
})

test('an invalid webhook signature is rejected before any email', async () => {
  const secret = standardSecret()
  const body = JSON.stringify({ type: 'order.paid', data: { product_id: CREATOR_PRODUCT_ID } })
  let called = false
  const response = await handlePolarWebhook(
    webhookRequest(body, {
      'webhook-id': 'msg_bad',
      'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
      'webhook-signature': 'v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    }),
    {
      env: { POLAR_WEBHOOK_SECRET: secret },
      fetchImpl: async () => {
        called = true
        return new Response('{}', { status: 200 })
      },
    },
  )
  assert.equal(response.status, 403)
  assert.equal(called, false)
})
