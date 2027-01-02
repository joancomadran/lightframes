import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { handlePolarKey, resetPolarKeyForTests } from '../api/_lib/polarKey.ts'
import { CREATOR_PRODUCT_ID } from '../api/_lib/polarWebhook.ts'
import { parseProKey, verifyProKey } from '../src/lib/pro.ts'
import { checkoutIdFromSearch, checkoutIdFromSuccessUrl } from '../src/lib/checkoutActivate.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

const checkoutId = '2c3d4e5f-6a7b-4c8d-8e9f-1a2b3c4d5e6f'
const orderId = '6f1c2a4e-8b3d-4e5f-9a7b-1c2d3e4f5a6b'

test.beforeEach(() => resetPolarKeyForTests())

test('checkout ids are read from the success return and ignored when malformed', () => {
  assert.equal(checkoutIdFromSearch(`?checkout=success&checkout_id=${checkoutId}`), checkoutId)
  assert.equal(checkoutIdFromSearch('?checkout=success&checkout_id=demo'), '')
  assert.equal(checkoutIdFromSearch(`?checkout_id=${checkoutId}`), '')
})

test('a succeeded Film Pack checkout returns a film key seeded by the paid order', async () => {
  const { pem, pub } = pair()
  const productId = 'film-product-placeholder'
  const calls = []
  const response = await handlePolarKey(new Request(`http://127.0.0.1/api/polar/key?checkout_id=${checkoutId}`), {
    env: {
      POLAR_ACCESS_TOKEN: 'polar_oat_test',
      POLAR_FILM_PACK_PRODUCT_ID: productId,
      PRO_PRIVATE_KEY: pem,
    },
    fetchImpl: async (url) => {
      calls.push(url)
      if (String(url).includes('/v1/checkouts/')) {
        return Response.json({ id: checkoutId, status: 'succeeded', product_id: productId })
      }
      return Response.json({ items: [{ id: orderId, status: 'paid' }] })
    },
  })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.kind, 'film')
  assert.equal(parseProKey(body.key)?.payload.p, 'film')
  assert.equal(await verifyProKey(body.key, pub), true)
  assert.equal(calls.length, 2)
  assert.match(String(calls[1]), /checkout_id=/)
})

test('a succeeded Creator checkout returns a Creator key and hides buyer details', async () => {
  const { pem, pub } = pair()
  const response = await handlePolarKey(new Request(`http://127.0.0.1/api/polar/key?checkout_id=${checkoutId}`), {
    env: { POLAR_ACCESS_TOKEN: 'polar_oat_test', PRO_PRIVATE_KEY: pem },
    fetchImpl: async (url) => {
      if (String(url).includes('/v1/checkouts/')) {
        return Response.json({
          id: checkoutId,
          status: 'succeeded',
          product_id: CREATOR_PRODUCT_ID,
          customer_email: 'buyer@example.com',
        })
      }
      return Response.json({ items: [{ id: orderId, status: 'paid' }] })
    },
  })
  const text = await response.text()
  assert.equal(response.status, 200)
  assert.equal(text.includes('buyer@example.com'), false)
  const body = JSON.parse(text)
  assert.equal(body.kind, 'pro')
  assert.equal(await verifyProKey(body.key, pub), true)
})

test('a missing Polar token does not unlock the checkout', async () => {
  const { pem } = pair()
  const response = await handlePolarKey(new Request(`http://127.0.0.1/api/polar/key?checkout_id=${checkoutId}`), {
    env: { PRO_PRIVATE_KEY: pem },
    fetchImpl: async () => {
      throw new Error('Polar should not be called')
    },
  })
  assert.equal(response.status, 503)
})

test('an unpaid or unknown checkout does not issue a key', async () => {
  const { pem } = pair()
  const pending = await handlePolarKey(new Request(`http://127.0.0.1/api/polar/key?checkout_id=${checkoutId}`), {
    env: { POLAR_ACCESS_TOKEN: 'polar_oat_test', PRO_PRIVATE_KEY: pem },
    fetchImpl: async () => Response.json({ id: checkoutId, status: 'confirmed', product_id: CREATOR_PRODUCT_ID }),
  })
  assert.equal(pending.status, 202)

  const missing = await handlePolarKey(new Request('http://127.0.0.1/api/polar/key?checkout_id=not-a-checkout'), {
    env: { POLAR_ACCESS_TOKEN: 'polar_oat_test', PRO_PRIVATE_KEY: pem },
    fetchImpl: async () => {
      throw new Error('Polar should not be called')
    },
  })
  assert.equal(missing.status, 400)
})

test('success URLs yield a checkout id only when Polar filled one in', () => {
  assert.equal(
    checkoutIdFromSuccessUrl(`https://www.lightframes.si/editor?checkout=success&checkout_id=${checkoutId}&product=film`),
    checkoutId,
  )
  assert.equal(
    checkoutIdFromSearch(`?checkout=success&checkout_id=${checkoutId}&product=film`),
    checkoutId,
  )
  assert.equal(checkoutIdFromSuccessUrl('https://www.lightframes.si/creator?checkout=success'), '')
})
