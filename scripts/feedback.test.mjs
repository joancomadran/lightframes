import test from 'node:test'
import assert from 'node:assert/strict'
import { feedbackConfig, handleFeedback, readFeedback, resetFeedbackForTests } from '../api/_lib/feedback.ts'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import {
  FEEDBACK_ASKED_KEY,
  markFeedbackAsked,
  resetFeedbackForTests as resetAskedForTests,
  sendFeedback,
  shouldAskFeedback,
} from '../src/lib/feedback.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'

const env = { RESEND_API_KEY: 're_test', FEEDBACK_TO: 'owner@example.com' }

const valid = {
  message: '  I still open another app for skin retouch.  ',
  email: 'Ada@Example.com',
  source: 'export',
  language: 'en',
  device: 'phone',
  version: '2026.12.13 · a6a3912',
  company_website: '',
}

function request(body, { ip = '203.0.113.20', origin = 'http://127.0.0.1', type = 'application/json' } = {}) {
  return new Request('http://127.0.0.1/api/feedback', {
    method: 'POST',
    headers: { 'content-type': type, host: '127.0.0.1', origin, 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function recorder(status = 200) {
  const calls = []
  return {
    calls,
    fetchImpl: async (url, init) => {
      calls.push({ url, init, body: JSON.parse(init.body) })
      return new Response(JSON.stringify({ id: 'email_1' }), { status })
    },
  }
}

function memory() {
  const data = {}
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

test('an answer is emailed as plain text with a reply-to and no IP', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  const response = await handleFeedback(request(valid), { fetchImpl, env })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer re_test')
  const sent = calls[0].body
  assert.deepEqual(sent.to, ['owner@example.com'])
  assert.equal(sent.from, 'Lightframes <onboarding@resend.dev>')
  assert.equal(sent.reply_to, 'ada@example.com')
  assert.equal(sent.html, undefined)
  assert.match(sent.subject, /^Lightframes feedback \(after export, en\): I still open another app/)
  assert.match(sent.text, /^I still open another app for skin retouch\.\n/)
  assert.match(sent.text, /Device: phone/)
  assert.match(sent.text, /Version: 2026\.12\.13 · a6a3912/)
  assert.doesNotMatch(JSON.stringify(sent), /203\.0\.113\.20/)
})

test('the email is optional and FEEDBACK_FROM overrides the sender', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  const response = await handleFeedback(request({ ...valid, email: '', source: 'link' }), {
    fetchImpl,
    env: { ...env, FEEDBACK_FROM: 'Lightframes <hello@lightframes.si>' },
  })
  assert.equal(response.status, 200)
  assert.equal(calls[0].body.reply_to, undefined)
  assert.equal(calls[0].body.from, 'Lightframes <hello@lightframes.si>')
  assert.match(calls[0].body.text, /Reply to: no email left/)
  assert.match(calls[0].body.subject, /editor link/)
})

test('bad input, other sites and bots are refused before Resend is called', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  const cases = [
    [request({ ...valid, message: '   ' }, { ip: '1' }), 400],
    [request({ ...valid, message: 'x'.repeat(2001) }, { ip: '2' }), 400],
    [request({ ...valid, email: 'not-an-email' }, { ip: '3' }), 400],
    [request({ ...valid, source: 'ads' }, { ip: '4' }), 400],
    [request(valid, { ip: '5', origin: 'https://evil.example' }), 403],
    [request(valid, { ip: '6', type: 'text/plain' }), 400],
    [request('{nope', { ip: '7' }), 400],
  ]
  for (const [req, status] of cases) {
    assert.equal((await handleFeedback(req, { fetchImpl, env })).status, status)
  }
  const bot = await handleFeedback(request({ ...valid, company_website: 'spam.example' }, { ip: '8' }), { fetchImpl, env })
  assert.equal(bot.status, 200)
  assert.equal(calls.length, 0)
})

test('three answers a minute per visitor, then 429', async () => {
  resetFeedbackForTests()
  const { fetchImpl } = recorder()
  const now = () => 1_000
  for (let i = 0; i < 3; i++) {
    assert.equal((await handleFeedback(request(valid), { fetchImpl, env, now })).status, 200)
  }
  assert.equal((await handleFeedback(request(valid), { fetchImpl, env, now })).status, 429)
})

test('missing configuration or a Resend failure is reported, not thrown', async () => {
  resetFeedbackForTests()
  assert.equal(feedbackConfig({ RESEND_API_KEY: 're_test' }), null)
  assert.equal((await handleFeedback(request(valid, { ip: 'a' }), { fetchImpl: recorder().fetchImpl, env: {} })).status, 503)
  assert.equal((await handleFeedback(request(valid, { ip: 'b' }), { fetchImpl: recorder(500).fetchImpl, env })).status, 502)
  const thrown = async () => {
    throw new Error('offline')
  }
  assert.equal((await handleFeedback(request(valid, { ip: 'c' }), { fetchImpl: thrown, env })).status, 502)
})

test('an odd version string is replaced, not forwarded', () => {
  assert.equal(readFeedback({ ...valid, version: '<script>' }).version, 'unknown')
  assert.equal(readFeedback({ ...valid, device: 'toaster' }).device, 'desktop')
})

test('the post-export question waits for the third export and is asked once', () => {
  resetAskedForTests()
  const store = memory()
  assert.equal(shouldAskFeedback(2, store), false)
  assert.equal(shouldAskFeedback(3, store), true)
  markFeedbackAsked(store)
  assert.equal(store.data[FEEDBACK_ASKED_KEY], '1')
  assert.equal(shouldAskFeedback(7, store), false)
  resetAskedForTests()
  assert.equal(shouldAskFeedback(7, store), false)
})

test('sending reports the outcome and analytics never see the text or email', async () => {
  const events = []
  setAnalyticsTransportForTests((name, props) => events.push({ name, props }))
  const ok = async () => new Response('{"ok":true}', { status: 200 })
  assert.equal(await sendFeedback({ ...valid }, ok), 'ok')
  assert.equal(await sendFeedback({ ...valid, message: ' ' }, ok), 'invalid')
  assert.equal(await sendFeedback(valid, async () => new Response('', { status: 429 })), 'rate')
  assert.equal(await sendFeedback(valid, async () => new Response('', { status: 503 })), 'unavailable')
  assert.equal(
    await sendFeedback(valid, async () => {
      throw new Error('offline')
    }),
    'failed',
  )
  assert.deepEqual(events, [{ name: 'feedback_sent', props: { source: 'export' } }])
})

test('copy exists in English and Spanish', () => {
  assert.equal(editorCopy('en').feedback.link, "What's missing?")
  assert.equal(editorCopy('es').feedback.link, '¿Qué echas en falta?')
  assert.equal(editorCopy('es').support.removeAds, 'Oculta los anuncios apoyando Lightframes')
})
