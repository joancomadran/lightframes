import test from 'node:test'
import assert from 'node:assert/strict'
import { handleWaitlist, resetWaitlistForTests } from '../api/_lib/waitlist.ts'
import { includeInSitemap } from '../src/site/sitemapFilter.mjs'
import { creator } from '../src/site/creator.ts'

const env = { RESEND_API_KEY: 're_test', RESEND_SEGMENT_ID: 'seg_creator' }

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function signupRequest(body, ip = '203.0.113.10') {
  return new Request('http://127.0.0.1/api/waitlist', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: '127.0.0.1',
      origin: 'http://127.0.0.1',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  })
}

const valid = {
  email: 'Ada@Example.com',
  plan: 'yearly',
  consent: true,
  language: 'en',
  company_website: '',
}

test('sitemap skips the creator experiment, the 404 and API routes', () => {
  assert.equal(includeInSitemap('https://www.lightframes.si/creator'), false)
  assert.equal(includeInSitemap('https://www.lightframes.si/es/creator'), false)
  assert.equal(includeInSitemap('https://www.lightframes.si/404'), false)
  assert.equal(includeInSitemap('https://www.lightframes.si/api/waitlist'), false)
  assert.equal(includeInSitemap('https://www.lightframes.si/privacy'), true)
  assert.equal(includeInSitemap('https://www.lightframes.si/es/privacidad'), true)
})

test('creator copy has no em dash and descriptions stay in range', () => {
  for (const lang of ['en', 'es']) {
    const page = creator[lang]
    const blob = JSON.stringify(page)
    assert.equal(blob.includes('\u2014'), false, lang)
    assert.equal(blob.includes('100% private'), false)
    assert.equal(blob.includes('100% privado'), false)
    assert.ok(page.description.length >= 140 && page.description.length <= 160, `${lang} ${page.description.length}`)
    assert.equal(page.faq.length >= 3 && page.faq.length <= 4, true)
  }
  assert.match(creator.en.promises.join(' '), /No uploads/)
  assert.match(creator.es.promises.join(' '), /Sin subir nada/)
})

test('missing Resend env returns 503 and does not call the API', async () => {
  resetWaitlistForTests()
  let called = false
  const response = await handleWaitlist(signupRequest(valid), {
    env: {},
    fetchImpl: async () => {
      called = true
      return jsonResponse(200, {})
    },
  })
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { ok: false, error: 'unavailable' })
  assert.equal(called, false)
})

test('a valid signup stores only email, plan and language on the segment', async () => {
  resetWaitlistForTests()
  const calls = []
  const response = await handleWaitlist(signupRequest(valid, '203.0.113.20'), {
    env,
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      if (String(url).endsWith('/contact-properties')) return jsonResponse(200, { id: 'prop' })
      if (String(url).endsWith('/contacts')) return jsonResponse(200, { id: 'con_1' })
      return jsonResponse(500, { message: 'unexpected' })
    },
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  const contact = calls.find((call) => String(call.url).endsWith('/contacts'))
  const body = JSON.parse(contact.init.body)
  assert.deepEqual(body, {
    email: 'ada@example.com',
    unsubscribed: false,
    properties: { plan: 'yearly', language: 'en' },
    segments: [{ id: 'seg_creator' }],
  })
  const forwarded = calls.some((call) => JSON.stringify(call.init.headers).includes('203.0.113'))
  assert.equal(forwarded, false)
  assert.equal(JSON.stringify(calls).includes('203.0.113'), false)
})

test('an existing contact is updated instead of duplicated', async () => {
  resetWaitlistForTests()
  const calls = []
  const response = await handleWaitlist(
    signupRequest({ ...valid, plan: 'monthly', language: 'es' }, '203.0.113.21'),
    {
      env,
      fetchImpl: async (url, init) => {
        calls.push({ url: String(url), method: init.method })
        if (String(url).endsWith('/contact-properties')) return jsonResponse(409, { message: 'already exists' })
        if (init.method === 'POST' && String(url).endsWith('/contacts')) {
          return jsonResponse(409, { message: 'Contact already exists' })
        }
        if (init.method === 'PATCH') return jsonResponse(200, { id: 'con_1' })
        if (String(url).includes('/segments/')) return jsonResponse(200, { id: 'seg_creator' })
        return jsonResponse(500, { message: 'unexpected' })
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal(calls.some((call) => call.method === 'PATCH' && call.url.endsWith('/contacts/ada%40example.com')), true)
  assert.equal(calls.some((call) => call.url.endsWith('/contacts/ada%40example.com/segments/seg_creator')), true)
})

test('a filled honeypot looks successful and stores nothing', async () => {
  resetWaitlistForTests()
  let called = false
  const response = await handleWaitlist(
    signupRequest({ ...valid, company_website: 'https://spam.example' }, '203.0.113.22'),
    {
      env,
      fetchImpl: async () => {
        called = true
        return jsonResponse(200, {})
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal(called, false)
})

test('an invalid email is rejected even when Resend is not configured', async () => {
  resetWaitlistForTests()
  let called = false
  const response = await handleWaitlist(signupRequest({ ...valid, email: 'not-an-email' }, '203.0.113.30'), {
    env: {},
    fetchImpl: async () => {
      called = true
      return jsonResponse(200, {})
    },
  })
  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { ok: false, error: 'invalid' })
  assert.equal(called, false)
})

test('invalid email, missing consent and a foreign origin are rejected', async () => {
  resetWaitlistForTests()
  const badEmail = await handleWaitlist(signupRequest({ ...valid, email: 'not-an-email' }, '203.0.113.23'), { env })
  assert.equal(badEmail.status, 400)
  const noConsent = await handleWaitlist(signupRequest({ ...valid, consent: false }, '203.0.113.24'), { env })
  assert.equal(noConsent.status, 400)
  const foreign = await handleWaitlist(
    new Request('http://127.0.0.1/api/waitlist', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'www.lightframes.si',
        origin: 'https://evil.example',
      },
      body: JSON.stringify(valid),
    }),
    { env },
  )
  assert.equal(foreign.status, 403)
})

test('the same address is rate limited without persisting it', async () => {
  resetWaitlistForTests()
  let contacts = 0
  const fetchImpl = async (url) => {
    if (String(url).endsWith('/contact-properties')) return jsonResponse(200, {})
    contacts += 1
    return jsonResponse(200, { id: 'con' })
  }
  for (let i = 0; i < 5; i++) {
    const response = await handleWaitlist(signupRequest(valid, '198.51.100.8'), { env, fetchImpl })
    assert.equal(response.status, 200)
  }
  const blocked = await handleWaitlist(signupRequest(valid, '198.51.100.8'), { env, fetchImpl })
  assert.equal(blocked.status, 429)
  assert.deepEqual(await blocked.json(), { ok: false, error: 'rate' })
  assert.equal(contacts, 5)
})
