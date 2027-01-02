import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { handleSubscribe, handleWelcomeUnsubscribe, unsubscribeToken } from '../api/_lib/subscribe.ts'
import { polarWelcomeDiscountBody, welcomeDay0Email, welcomeDay3Email, welcomeDay6Email } from '../api/_lib/welcomeEmails.ts'
import { memoryRecoverStore } from '../api/_lib/recoverStore.ts'
import { memoryWelcomeStore } from '../api/_lib/welcomeStore.ts'
import { CREATOR_PRODUCT_ID } from '../api/_lib/polarWebhook.ts'
import { RECOVER_EMAIL_LIMIT, RECOVER_IP_LIMIT } from '../api/_lib/recoverKey.ts'
import { parseProKey, verifyProKey } from '../src/lib/pro.ts'

function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    pub: publicKey.export({ format: 'jwk' }).x,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  }
}

function request(body, ip = '203.0.113.8') {
  return new Request('http://127.0.0.1/api/subscribe', {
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

function env(pem) {
  return {
    PRO_PRIVATE_KEY: pem,
    RESEND_API_KEY: 're_test',
    RESEND_WELCOME_SEGMENT_ID: 'seg_welcome',
    POLAR_DISCOUNT_TOKEN: 'polar_discount',
  }
}

test('subscribe rejects a missing email, missing consent, and a filled honeypot stays quiet', async () => {
  const { pem } = pair()
  const store = memoryRecoverStore()
  const bad = await handleSubscribe(request({ email: 'nope', consent: true }), { env: env(pem), store, fetchImpl: async () => new Response('{}') })
  assert.equal(bad.status, 400)
  const noConsent = await handleSubscribe(request({ email: 'a@example.com' }), { env: env(pem), store, fetchImpl: async () => new Response('{}') })
  assert.equal(noConsent.status, 400)
  assert.equal((await noConsent.json()).error, 'consent')
  const trap = await handleSubscribe(
    request({ email: 'a@example.com', consent: true, company_website: 'http://spam.test' }),
    { env: env(pem), store, fetchImpl: async () => new Response('{}') },
  )
  assert.equal(trap.status, 200)
  assert.equal((await trap.json()).key, undefined)
})

test('subscribe reuses the recover limiter: 3 per email per day and 10 per IP per hour', async () => {
  const { pem } = pair()
  const store = memoryRecoverStore(() => 1_000)
  const fetchImpl = async (url) => {
    if (String(url).includes('/emails')) return new Response(JSON.stringify({ id: 'em_1' }), { status: 200 })
    return new Response('{}', { status: 200 })
  }
  for (let i = 0; i < RECOVER_EMAIL_LIMIT; i++) {
    const ok = await handleSubscribe(request({ email: 'same@example.com', consent: true, language: 'en' }), {
      env: env(pem),
      store,
      fetchImpl,
      now: () => 1_000,
      scheduleStore: memoryWelcomeStore(),
    })
    assert.equal(ok.status, 200)
  }
  const blocked = await handleSubscribe(request({ email: 'same@example.com', consent: true }), {
    env: env(pem),
    store,
    fetchImpl,
    now: () => 1_000,
    scheduleStore: memoryWelcomeStore(),
  })
  assert.equal(blocked.status, 429)

  const ipStore = memoryRecoverStore(() => 2_000)
  for (let i = 0; i < RECOVER_IP_LIMIT; i++) {
    const ok = await handleSubscribe(request({ email: `n${i}@example.com`, consent: true }, '198.51.100.9'), {
      env: env(pem),
      store: ipStore,
      fetchImpl,
      now: () => 2_000,
      scheduleStore: memoryWelcomeStore(),
    })
    assert.equal(ok.status, 200)
  }
  const ipBlocked = await handleSubscribe(request({ email: 'other@example.com', consent: true }, '198.51.100.9'), {
    env: env(pem),
    store: ipStore,
    fetchImpl,
    now: () => 2_000,
    scheduleStore: memoryWelcomeStore(),
  })
  assert.equal(ipBlocked.status, 429)
})

test('the Polar discount payload is 5 EUR off Creator, one redemption, seven days', () => {
  const body = polarWelcomeDiscountBody({ code: 'LFTESTCODE', endsAt: '2027-01-09T00:00:00.000Z' })
  assert.equal(body.type, 'fixed')
  assert.equal(body.duration, 'once')
  assert.deepEqual(body.amounts, { eur: 500 })
  assert.equal(body.max_redemptions, 1)
  assert.equal(body.ends_at, '2027-01-09T00:00:00.000Z')
  assert.deepEqual(body.products, [CREATOR_PRODUCT_ID])
  assert.equal(body.code, 'LFTESTCODE')
})

test('subscribe creates a unique discount, adds the contact, and schedules the three emails', async () => {
  const { pem, pub } = pair()
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : null })
    if (String(url).includes('/v1/discounts')) return new Response(JSON.stringify({ id: 'disc_1' }), { status: 201 })
    if (String(url).includes('/emails') && init?.method === 'POST') {
      return new Response(JSON.stringify({ id: `em_${calls.length}` }), { status: 200 })
    }
    return new Response(JSON.stringify({ id: 'ct_1' }), { status: 200 })
  }
  const now = Date.parse('2027-01-02T12:00:00.000Z')
  const response = await handleSubscribe(request({ email: 'Pat@Example.com', consent: true, language: 'es' }), {
    env: env(pem),
    store: memoryRecoverStore(() => now),
    scheduleStore: memoryWelcomeStore(),
    fetchImpl,
    now: () => now,
  })
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(data.ok, true)
  assert.match(data.key, /^LF-WELCOME-/)
  assert.equal(await verifyProKey(data.key, pub), true)
  assert.equal(parseProKey(data.key)?.payload.p, 'welcome')
  assert.equal(typeof data.discountCode, 'string')
  assert.equal(data.expiresAt, '2027-01-09T12:00:00.000Z')

  const discount = calls.find((call) => call.url.includes('/v1/discounts'))
  assert.ok(discount)
  assert.equal(discount.body.amounts.eur, 500)
  assert.equal(discount.body.max_redemptions, 1)
  assert.equal(discount.body.products[0], CREATOR_PRODUCT_ID)
  assert.equal(discount.body.code, data.discountCode)

  const contact = calls.find((call) => call.url.endsWith('/contacts'))
  assert.equal(contact.body.email, 'pat@example.com')
  assert.equal(contact.body.segments[0].id, 'seg_welcome')

  const emails = calls.filter((call) => call.url.endsWith('/emails'))
  assert.equal(emails.length, 3)
  assert.equal(emails[0].body.scheduled_at, undefined)
  assert.equal(emails[1].body.scheduled_at, '2027-01-05T12:00:00.000Z')
  assert.equal(emails[2].body.scheduled_at, '2027-01-08T12:00:00.000Z')
  assert.match(emails[0].body.subject, /bienvenida/)
  assert.match(emails[0].body.text, /clave/)
  assert.match(emails[0].body.text, /9 de enero de 2027/)
  assert.equal(emails[0].body.from, 'Lightframes <support@lightframes.si>')
  assert.ok(emails[0].body.headers['List-Unsubscribe'])
  assert.equal(emails[0].body.text.includes('—'), false)
  assert.equal(emails[2].body.subject.includes('5 €'), true)
})

test('subscribe skips the Polar discount when POLAR_DISCOUNT_TOKEN is missing', async () => {
  const { pem } = pair()
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(String(url))
    if (String(url).includes('/emails')) return new Response(JSON.stringify({ id: 'em_x' }), { status: 200 })
    return new Response('{}', { status: 200 })
  }
  const bare = env(pem)
  delete bare.POLAR_DISCOUNT_TOKEN
  const response = await handleSubscribe(request({ email: 'skip@example.com', consent: true }), {
    env: bare,
    store: memoryRecoverStore(),
    scheduleStore: memoryWelcomeStore(),
    fetchImpl,
  })
  const data = await response.json()
  assert.equal(data.discountCode, null)
  assert.equal(calls.some((url) => url.includes('/v1/discounts')), false)
  const emails = calls.filter((url) => url.endsWith('/emails'))
  assert.equal(emails.length, 2)
})

test('welcome email copy stays honest and has no em dash', () => {
  const day0 = welcomeDay0Email({
    lang: 'en',
    key: 'LF-WELCOME-abc',
    discountCode: 'LFCODE12',
    expiresAt: '2027-01-09T12:00:00.000Z',
    checkoutUrl: 'https://www.lightframes.si/creator?discount_code=LFCODE12',
    unsubUrl: 'https://www.lightframes.si/api/welcome-unsubscribe',
  })
  const day3 = welcomeDay3Email({ lang: 'en', unsubUrl: 'https://example.test/unsub' })
  const day6 = welcomeDay6Email({
    lang: 'en',
    discountCode: 'LFCODE12',
    expiresAt: '2027-01-09T12:00:00.000Z',
    checkoutUrl: 'https://www.lightframes.si/creator?discount_code=LFCODE12',
    unsubUrl: 'https://example.test/unsub',
  })
  for (const mail of [day0, day3, day6]) {
    assert.equal(mail.subject.includes('—'), false)
    assert.equal(mail.text.includes('—'), false)
    assert.equal(mail.html.includes('—'), false)
  }
  assert.match(day0.text, /expires on 9 January 2027/)
  assert.match(day6.text, /4× upscale/)
  assert.match(day0.html, /Use my 5 € discount/)
  assert.match(day0.html, /href="https:\/\/www.lightframes.si\/creator\?discount_code=LFCODE12"/)
  assert.equal(day0.html.includes('Open checkout:'), false)
  assert.match(day0.html, /logo.png/)
  assert.match(day3.html, /batch-tip.jpg/)
  assert.match(day6.html, /Use my 5 € discount/)
  assert.match(day6.html, /All current and future preset packs/)
  const day0es = welcomeDay0Email({
    lang: 'es',
    key: 'LF-WELCOME-abc',
    discountCode: 'LFCODE12',
    expiresAt: '2027-01-09T12:00:00.000Z',
    checkoutUrl: 'https://www.lightframes.si/es/creator?discount_code=LFCODE12',
    unsubUrl: 'https://www.lightframes.si/api/welcome-unsubscribe',
  })
  assert.match(day0es.html, /Usar mi descuento de 5 €/)
  assert.match(day0es.html, /Tus fotos nunca salen de tu dispositivo/)
  assert.match(day0es.text, /clave/)
})

test('unsubscribe checks the token and cancels remaining scheduled emails', async () => {
  const { pem } = pair()
  const email = 'pat@example.com'
  const token = unsubscribeToken(email, pem)
  const store = memoryWelcomeStore()
  await store.set('welcome:sched:x', [], 10)
  const { recoverHash } = await import('../api/_lib/recoverStore.ts')
  await store.set(`welcome:sched:${recoverHash(email)}`, ['em_day3', 'em_day6'], 10)
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), method: init?.method })
    return new Response('{}', { status: 200 })
  }
  const bad = await handleWelcomeUnsubscribe(
    new Request('http://127.0.0.1/api/welcome-unsubscribe?email=pat@example.com&token=nope'),
    { env: env(pem), fetchImpl, scheduleStore: store },
  )
  assert.equal(bad.status, 200)
  assert.match(await bad.text(), /not valid/)

  const ok = await handleWelcomeUnsubscribe(
    new Request(`http://127.0.0.1/api/welcome-unsubscribe?email=${email}&token=${token}&lang=es`),
    { env: env(pem), fetchImpl, scheduleStore: store },
  )
  assert.match(await ok.text(), /Baja confirmada/)
  assert.equal(calls.some((call) => call.url.includes('/emails/em_day3/cancel')), true)
  assert.equal(calls.some((call) => call.url.includes('/emails/em_day6/cancel')), true)
})
