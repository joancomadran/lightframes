import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { issueCreatorKey, issueFilmPackKey } from '../api/_lib/creatorKey.ts'
import { expectedFilmPackProductId, FILM_PACK_PRODUCT_ID, handlePolarWebhook, polarWebhookKeys } from '../api/_lib/polarWebhook.ts'
import { FILM_PACK_CHECKOUT_URL, filmPackCheckoutUrl } from '../src/site/filmPack.ts'
import { FILM_PACK_LOOKS, FILM_PACK_PRESETS, isFilmPackPreset } from '../src/lib/filmPackPresets.ts'
import { buildFilmPackCube, buildFilmPackXmp } from '../src/lib/filmPackExport.ts'
import { parseXmpToEdits } from '../src/lib/xmpPreset.ts'
import { parseCubeLut } from '../src/lib/cubeLut.ts'
import { parseProKey, verifyProKey } from '../src/lib/pro.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { creator } from '../src/site/creator.ts'
import { freePresetsPack } from '../src/site/freePresetsPack.ts'
import { createHmac } from 'node:crypto'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

test('the Film Pack has 12 original looks in four groups of three', () => {
  assert.equal(FILM_PACK_LOOKS.length, 12)
  assert.equal(FILM_PACK_PRESETS.length, 12)
  for (const group of ['warm', 'cool', 'portrait', 'bw']) {
    assert.equal(FILM_PACK_LOOKS.filter((look) => look.group === group).length, 3, group)
  }
  const names = FILM_PACK_LOOKS.map((look) => look.name).join(' ')
  for (const banned of ['Kodak', 'Fuji', 'Portra', 'Ektar', 'Cinestill', 'Fujifilm']) {
    assert.equal(names.includes(banned), false, banned)
  }
  assert.equal(FILM_PACK_PRESETS.every((preset) => isFilmPackPreset(preset.id)), true)
})

test('each Film Pack look exports a readable .xmp and a 33 cube', () => {
  for (const preset of FILM_PACK_PRESETS) {
    const xmp = buildFilmPackXmp(preset.name, preset.edits)
    const parsed = parseXmpToEdits(xmp)
    assert.equal(Math.round(parsed.temperature), Math.round(preset.edits.temperature), preset.id)
    const cube = parseCubeLut(buildFilmPackCube(preset.name, preset.edits))
    assert.equal(cube.size, 33, preset.id)
  }
})

test('a Film Pack key verifies and does not parse as junk', async () => {
  const { pub, pem } = pair()
  const key = issueFilmPackKey(pem, { now: Date.UTC(2027, 0, 2), orderId: 'ord_film_1' })
  assert.ok(key.startsWith('LF-FILM-'))
  assert.equal(parseProKey(key)?.payload.p, 'film')
  assert.equal(await verifyProKey(key, pub), true)
  const creator = issueCreatorKey(pem)
  assert.equal(parseProKey(creator)?.payload.p, 'pro')
})

test('Film Pack copy is in English and Spanish without an em dash', () => {
  for (const lang of ['en', 'es']) {
    const copy = editorCopy(lang)
    const blob = JSON.stringify({ presets: copy.presets, filmPack: copy.filmPack, creator: creator[lang].included, page: freePresetsPack[lang].filmLead })
    assert.equal(blob.includes('\u2014'), false, lang)
    assert.equal(blob.includes('\u2013'), false, lang)
  }
  assert.equal(editorCopy('en').presets.filmPack, 'Film Pack')
  assert.equal(editorCopy('es').presets.filmPack, 'Pack Film')
  assert.equal(editorCopy('en').presets.filmPackIncluded, 'Included')
  assert.equal(editorCopy('es').presets.filmPackIncluded, 'Incluido')
  assert.equal(editorCopy('en').presets.buyFilmPack, 'Buy pack · 9 €')
  assert.equal(editorCopy('es').presets.buyFilmPack, 'Comprar pack · 9 €')
  assert.equal(editorCopy('en').presets.haveFilmKey, 'I have a key')
  assert.equal(editorCopy('es').presets.haveFilmKey, 'Tengo una clave')
  assert.equal(JSON.stringify(editorCopy('es')).includes(' key'), false)
  assert.equal(FILM_PACK_PRODUCT_ID, 'b6039acc-15f2-47c4-9fba-9042f5d9c085')
  assert.equal(expectedFilmPackProductId({}), FILM_PACK_PRODUCT_ID)
  assert.match(filmPackCheckoutUrl('es') ?? '', new RegExp(FILM_PACK_CHECKOUT_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.equal(editorCopy('en').filmPack.unlocks, 'Unlocks right away. We also email you a key for your other devices.')
  assert.match(editorCopy('es').filmPack.unlocks, /desbloquea al momento/)
  assert.match(creator.en.included.map((item) => item.text).join(' '), /All current and future preset packs included/)
  assert.match(creator.es.included.map((item) => item.text).join(' '), /Incluye todos los packs de presets actuales y futuros/)
  assert.equal(freePresetsPack.en.filmLooks.length, 12)
  assert.equal(freePresetsPack.es.filmLooks.length, 12)
  assert.match(freePresetsPack.en.filmLead, /9 €, one-time payment/)
  assert.match(freePresetsPack.es.filmLead, /9 €, pago único/)
  assert.equal(editorCopy('en').creator.promo.price, '29 €, one-time payment')
  assert.equal(editorCopy('es').creator.promo.price, '29 €, pago único')
  assert.equal('checkoutSoon' in editorCopy('en').filmPack, false)
  assert.equal('checkoutSoon' in editorCopy('es').filmPack, false)
})

test('a paid Film Pack order emails a film key for the baked-in product id', async () => {
  const { pem, pub } = pair()
  const secret = `whsec_${Buffer.from('standard-webhooks-secret-bytes!!').toString('base64')}`
  const payload = {
    type: 'order.paid',
    data: { id: 'ord_film_default', product_id: FILM_PACK_PRODUCT_ID, customer: { email: 'buyer@example.com' } },
  }
  const body = JSON.stringify(payload)
  const id = 'msg_film_default'
  const timestamp = String(Math.floor(Date.now() / 1000))
  const keyBytes = polarWebhookKeys(secret)[0]
  const signature = `v1,${createHmac('sha256', keyBytes).update(`${id}.${timestamp}.${body}`).digest('base64')}`
  const calls = []
  const response = await handlePolarWebhook(
    new Request('http://127.0.0.1/api/polar/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'webhook-id': id,
        'webhook-timestamp': timestamp,
        'webhook-signature': signature,
      },
      body,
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
  const sent = JSON.parse(String(calls[0].init.body))
  assert.match(sent.subject, /Film Pack/)
  assert.match(sent.text, /Pack Film/)
  const key = sent.text.split('\n').find((line) => line.startsWith('LF-FILM-'))
  assert.ok(key)
  assert.equal(await verifyProKey(key, pub), true)
})

test('a paid Film Pack order emails a film key when the product id is set', async () => {
  const { pem, pub } = pair()
  const secret = `whsec_${Buffer.from('standard-webhooks-secret-bytes!!').toString('base64')}`
  const productId = 'film-product-placeholder'
  const payload = {
    type: 'order.paid',
    data: { id: 'ord_film_9', product_id: productId, customer: { email: 'buyer@example.com' } },
  }
  const body = JSON.stringify(payload)
  const id = 'msg_film'
  const timestamp = String(Math.floor(Date.now() / 1000))
  const keyBytes = polarWebhookKeys(secret)[0]
  const signature = `v1,${createHmac('sha256', keyBytes).update(`${id}.${timestamp}.${body}`).digest('base64')}`
  const calls = []
  const response = await handlePolarWebhook(
    new Request('http://127.0.0.1/api/polar/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'webhook-id': id,
        'webhook-timestamp': timestamp,
        'webhook-signature': signature,
      },
      body,
    }),
    {
      env: {
        POLAR_WEBHOOK_SECRET: secret,
        POLAR_FILM_PACK_PRODUCT_ID: productId,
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
  assert.equal(calls.length, 1)
  const sent = JSON.parse(String(calls[0].init.body))
  const key = sent.text.split('\n').find((line) => line.startsWith('LF-FILM-'))
  assert.ok(key)
  assert.equal(await verifyProKey(key, pub), true)
  assert.equal(expectedFilmPackProductId({ POLAR_FILM_PACK_PRODUCT_ID: productId }), productId)
})
