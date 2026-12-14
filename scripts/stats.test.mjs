import test from 'node:test'
import assert from 'node:assert/strict'
import {
  STATS_QUERIES,
  collectStats,
  handleStats,
  keyMatches,
  queryUrl,
  rangeFor,
  resetStatsForTests,
  statsConfig,
  toDays,
  toRows,
  dimensionValue,
  rowShape,
} from '../api/_lib/stats.ts'
import { includeInSitemap } from '../src/site/sitemapFilter.mjs'

const env = {
  STATS_KEY: 'correct-horse-battery',
  VERCEL_ANALYTICS_TOKEN: 'vercel_token',
  STATS_PROJECT_ID: 'prj_123',
  STATS_TEAM_ID: 'team_abc',
}
const NOW = Date.parse('2026-12-14T15:30:00Z')

function request(key, { days = '30', ip = '203.0.113.9', method = 'GET' } = {}) {
  const headers = { host: '127.0.0.1', 'x-forwarded-for': ip }
  if (key !== undefined) headers.authorization = `Bearer ${key}`
  return new Request(`http://127.0.0.1/api/stats?days=${days}`, { method, headers })
}

/** Answers like Vercel's query API, keyed by the query's endpoint and `by`. */
function fakeVercel({ fail = () => false } = {}) {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    const parsed = new URL(url)
    const endpoint = parsed.pathname.replace('/v1/query/web-analytics/', '')
    const by = parsed.searchParams.getAll('by')
    const filter = parsed.searchParams.get('filter') ?? ''
    if (fail(endpoint, by, filter)) return new Response('{"error":"nope"}', { status: 403 })
    let data
    if (endpoint === 'visits/count') data = { pageviews: 900, visitors: 300 }
    else if (by[0] === 'day') {
      const visits = endpoint.startsWith('visits/')
      data = [
        { timestamp: '2026-12-13T00:00:00.000Z', visitors: 20, ...(visits ? { pageviews: 40 } : { count: 12 }) },
        { timestamp: '2026-12-12T00:00:00.000Z', visitors: 15, ...(visits ? { pageviews: 30 } : { count: 9 }) },
      ]
    } else if (by[0] === 'eventName') {
      data = [
        { eventName: 'editor_opened', count: 120, visitors: 80 },
        { eventName: 'export_completed', count: 60, visitors: 25 },
      ]
    } else if (by[0] === 'referrerHostname') {
      data = [
        { referrerHostname: 'www.google.com', pageviews: 50, visitors: 40 },
        { referrerHostname: null, pageviews: 70, visitors: 60 },
      ]
    } else if (by[0].startsWith('eventData/')) {
      data = [
        { eventData: 'heal', count: 3, visitors: 3 },
        { eventData: 'crop', count: 9, visitors: 7 },
      ]
    } else data = [{ [by[0]]: 'x', pageviews: 1, visitors: 1 }]
    return new Response(JSON.stringify({ version: 1, query: {}, data }), { status: 200 })
  }
  return { calls, fetchImpl }
}

test('config needs a long key, a token and a project; the team may be an id or a slug', () => {
  assert.equal(statsConfig({}), null)
  assert.equal(statsConfig({ ...env, STATS_KEY: 'short' }), null)
  assert.equal(statsConfig({ ...env, VERCEL_ANALYTICS_TOKEN: '' }), null)
  assert.deepEqual(statsConfig({ ...env, STATS_PROJECT_ID: '', VERCEL_PROJECT_ID: 'prj_sys' }), {
    key: env.STATS_KEY,
    token: 'vercel_token',
    projectId: 'prj_sys',
    teamId: 'team_abc',
  })
  assert.equal(statsConfig({ ...env, STATS_TEAM_ID: 'my-team' }).slug, 'my-team')
  assert.equal(statsConfig({ ...env, STATS_TEAM_ID: '' }).teamId, undefined)
})

test('the key comparison is exact', () => {
  assert.equal(keyMatches('correct-horse-battery', 'correct-horse-battery'), true)
  assert.equal(keyMatches('correct-horse-batter', 'correct-horse-battery'), false)
  assert.equal(keyMatches('', 'correct-horse-battery'), false)
})

test('the range starts at UTC midnight and query URLs carry project, team, dimensions and filter', () => {
  const range = rangeFor(7, NOW)
  assert.equal(range.since, '2026-12-08T00:00:00.000Z')
  assert.equal(range.until, '2026-12-14T15:30:00.000Z')
  const tools = STATS_QUERIES.find((q) => q.id === 'tools')
  const url = new URL(queryUrl(tools, statsConfig(env), range))
  assert.equal(url.origin + url.pathname, 'https://api.vercel.com/v1/query/web-analytics/events/aggregate')
  assert.equal(url.searchParams.get('projectId'), 'prj_123')
  assert.equal(url.searchParams.get('teamId'), 'team_abc')
  assert.deepEqual(url.searchParams.getAll('by'), ['eventData/tool'])
  assert.equal(url.searchParams.get('filter'), "eventName eq 'tool_used'")
})

test('rows are read under the dimension name, eventData included, and days are sorted', () => {
  assert.deepEqual(toRows({ data: [{ eventData: 'crop', count: 2, visitors: 1 }, { eventData: 'heal', count: 5, visitors: 4 }] }, 'eventData/tool'), [
    { name: 'heal', count: 5, visitors: 4 },
    { name: 'crop', count: 2, visitors: 1 },
  ])
  assert.deepEqual(toRows({ data: [{ referrerHostname: null, pageviews: 3, visitors: 2 }] }, 'referrerHostname'), [
    { name: '(none)', count: 3, visitors: 2 },
  ])
  assert.deepEqual(
    toDays({ data: [{ timestamp: '2026-12-02T00:00:00Z', count: 1, visitors: 1 }, { timestamp: '2026-12-01T00:00:00Z', count: 2, visitors: 2 }] }).map((d) => d.date),
    ['2026-12-01', '2026-12-02'],
  )
  assert.deepEqual(toRows({ data: 'nope' }, 'country'), [])
  assert.deepEqual(toDays(null), [])
})

test('every query goes to Vercel with the token, and the answer is one compact object', async () => {
  const vercel = fakeVercel()
  const stats = await collectStats(statsConfig(env), 30, { fetchImpl: vercel.fetchImpl, now: NOW })
  assert.equal(vercel.calls.length, STATS_QUERIES.length)
  assert.ok(vercel.calls.every((call) => call.init.headers.authorization === 'Bearer vercel_token'))
  assert.deepEqual(stats.totals, { pageviews: 900, visitors: 300 })
  assert.deepEqual(stats.daily.map((d) => d.date), ['2026-12-12', '2026-12-13'])
  assert.equal(stats.daily[1].count, 40, 'visit rows count pageviews')
  assert.equal(stats.exportDaily[1].count, 12, 'event rows count events')
  assert.deepEqual(stats.lists.tools.map((r) => r.name), ['crop', 'heal'])
  assert.deepEqual(stats.lists.referrers.map((r) => r.name), ['(none)', 'www.google.com'])
  assert.equal(stats.lists.events[0].name, 'editor_opened')
  assert.deepEqual(stats.missing, [])
})

test('a failing query leaves its card empty; all failing is an error', async () => {
  const partial = fakeVercel({ fail: (endpoint) => endpoint.startsWith('events/') })
  const stats = await collectStats(statsConfig(env), 7, { fetchImpl: partial.fetchImpl, now: NOW })
  assert.ok(stats.missing.includes('tools'))
  assert.ok(!stats.missing.includes('daily'))
  assert.deepEqual(stats.lists.tools, [])

  const broken = fakeVercel({ fail: () => true })
  assert.equal(await collectStats(statsConfig(env), 7, { fetchImpl: broken.fetchImpl, now: NOW }), null)
})

test('the endpoint needs the key, rate-limits wrong ones, and caches answers for ten minutes', async () => {
  resetStatsForTests()
  const vercel = fakeVercel()
  const deps = { env, fetchImpl: vercel.fetchImpl, now: () => NOW }

  const missing = await handleStats(new Request('http://127.0.0.1/api/stats'), { ...deps, env: {} })
  assert.equal(missing.status, 503)

  const none = await handleStats(request(undefined), deps)
  assert.equal(none.status, 401)
  assert.equal(none.headers.get('cache-control'), 'private, no-store')
  assert.equal(vercel.calls.length, 0)

  const ok = await handleStats(request(env.STATS_KEY), deps)
  assert.equal(ok.status, 200)
  const body = await ok.json()
  assert.equal(body.ok, true)
  assert.equal(body.cached, false)
  assert.equal(body.stats.days, 30)

  const again = await handleStats(request(env.STATS_KEY), deps)
  assert.equal((await again.json()).cached, true)
  assert.equal(vercel.calls.length, STATS_QUERIES.length, 'the second answer came from the cache')

  const later = await handleStats(request(env.STATS_KEY), { ...deps, now: () => NOW + 11 * 60_000 })
  assert.equal((await later.json()).cached, false)

  assert.equal((await handleStats(request(env.STATS_KEY, { days: '365' }), deps)).status, 400)
  assert.equal((await handleStats(request(env.STATS_KEY, { method: 'POST' }), deps)).status, 405)

  for (let i = 0; i < 4; i++) assert.equal((await handleStats(request('guess', { ip: '198.51.100.7' }), deps)).status, 401)
  assert.equal((await handleStats(request('guess', { ip: '198.51.100.7' }), deps)).status, 401)
  assert.equal((await handleStats(request(env.STATS_KEY, { ip: '198.51.100.7' }), deps)).status, 429, 'locked out, even with the key')
  assert.equal((await handleStats(request(env.STATS_KEY, { ip: '198.51.100.8' }), deps)).status, 200, 'other addresses are unaffected')
})

test('Vercel answering nothing is a 502', async () => {
  resetStatsForTests()
  const broken = fakeVercel({ fail: () => true })
  const res = await handleStats(request(env.STATS_KEY), { env, fetchImpl: broken.fetchImpl, now: () => NOW })
  assert.equal(res.status, 502)
  assert.deepEqual(await res.json(), { ok: false, error: 'failed' })
})

test('/stats stays out of the sitemap', () => {
  assert.equal(includeInSitemap('https://lightframes.si/stats'), false)
  assert.equal(includeInSitemap('https://lightframes.si/editor'), true)
})

test('eventData values are found wherever Vercel puts them', () => {
  const dim = 'eventData/tool'
  assert.equal(dimensionValue({ eventData: 'crop', count: 1 }, dim), 'crop')
  assert.equal(dimensionValue({ 'eventData/tool': 'crop', count: 1 }, dim), 'crop')
  assert.equal(dimensionValue({ tool: 'crop', count: 1 }, dim), 'crop')
  assert.equal(dimensionValue({ eventData: { tool: 'crop' }, count: 1 }, dim), 'crop')
  assert.equal(dimensionValue({ key: 'crop', count: 1, visitors: 1 }, dim), 'crop')
  assert.equal(dimensionValue({ country: 'ES', pageviews: 1 }, 'country'), 'ES')
  assert.equal(dimensionValue({ referrerHostname: null, pageviews: 1, visitors: 1 }, 'referrerHostname'), null)
  assert.equal(rowShape({ data: [{ weird: [1], other: null, count: 2 }] }), 'weird:object other:null')
})
