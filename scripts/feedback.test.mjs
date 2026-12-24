import test from 'node:test'
import assert from 'node:assert/strict'
import { feedbackConfig, handleFeedback, readFeedback, resetFeedbackForTests } from '../api/_lib/feedback.ts'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import { sendFeedback } from '../src/lib/feedback.ts'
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

test('an answer is emailed as HTML and plain text, with a reply-to and no IP', async () => {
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
  assert.equal(sent.subject, 'Lightframes · «I still open another app for skin retouch.»')
  assert.match(sent.text, /\nI still open another app for skin retouch\.\n/)
  assert.match(sent.text, /Dispositivo: Móvil/)
  assert.match(sent.text, /Versión: 2026\.12\.13 · a6a3912/)
  assert.match(sent.text, /Desde: Pregunta tras exportar/)
  assert.match(sent.html, /I still open another app for skin retouch\./)
  assert.match(sent.html, /href="mailto:ada@example\.com"/)
  assert.match(sent.html, /Responder a ada@example\.com/)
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
  assert.match(calls[0].body.text, /Correo: No ha dejado correo/)
  assert.match(calls[0].body.text, /Desde: Enlace «¿Qué echas en falta\?»/)
  assert.doesNotMatch(calls[0].body.html, /mailto:/)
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

test('whatever the visitor typed is shown as text, never as HTML', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  const message = '<img src=x onerror=alert(1)> & "quotes"\n<script>alert(2)</script>'
  await handleFeedback(request({ ...valid, message, email: "o'brien&co@example.com" }), { fetchImpl, env })
  const { html, text } = calls[0].body
  assert.doesNotMatch(html, /<img|<script|onerror=alert\(1\)>/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;quotes&quot;/)
  assert.match(html, /href="mailto:o&#39;brien%26co@example\.com"/)
  assert.match(text, /<img src=x onerror=alert\(1\)>/)
})

test('an odd version string is replaced, not forwarded', () => {
  assert.equal(readFeedback({ ...valid, version: '<script>' }).version, 'unknown')
  assert.equal(readFeedback({ ...valid, device: 'toaster' }).device, 'desktop')
})

test('the "what for" answer rides along in the email, and only a known one', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  await handleFeedback(request({ ...valid, use: 'pro' }), { fetchImpl, env })
  assert.match(calls[0].body.text, /Para qué lo usa: Trabajo de fotógrafo \(encargos, clientes\)/)
  assert.match(calls[0].body.subject, /^Lightframes · Profesional · «/)
  await handleFeedback(request({ ...valid, use: 'toString' }), { fetchImpl, env })
  assert.match(calls[1].body.text, /Para qué lo usa: No ha respondido/)
  assert.equal(readFeedback({ ...valid, use: '<b>' }).use, undefined)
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
})

test('optional thank-you answers ride along in the email, and only known ones', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  await handleFeedback(
    request({ ...valid, why: 'local', cloudAi: 'no', cloudPlan: 'none' }),
    { fetchImpl, env },
  )
  assert.match(calls[0].body.text, /Por qué eligió Lightframes: Porque las fotos no se suben/)
  assert.match(calls[0].body.text, /IA en la nube: No/)
  assert.match(calls[0].body.text, /Plan Pro de IA en la nube: No lo usaría/)
  await handleFeedback(request({ ...valid, why: 'toString', cloudAi: '<b>', cloudPlan: 'gold' }), { fetchImpl, env })
  assert.match(calls[1].body.text, /Por qué eligió Lightframes: No ha respondido/)
  assert.equal(readFeedback({ ...valid, why: '<b>' }).why, undefined)
})

test('how they heard about Lightframes rides along in the email, and only a known source', async () => {
  resetFeedbackForTests()
  const { calls, fetchImpl } = recorder()
  await handleFeedback(request({ ...valid, referral: 'chatgpt' }), { fetchImpl, env })
  assert.match(calls[0].body.text, /Cómo nos conoció: ChatGPT/)
  await handleFeedback(request({ ...valid, referral: 'hasOwnProperty' }), { fetchImpl, env })
  assert.match(calls[1].body.text, /Cómo nos conoció: No ha respondido/)
  assert.equal(readFeedback({ ...valid, referral: '<b>' }).referral, undefined)
})
