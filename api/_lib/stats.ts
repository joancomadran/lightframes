/**
 * Private stats for the maintainer: reads Vercel Web Analytics through its query API and returns one
 * compact JSON for the /stats page. Only aggregates leave Vercel; there is no per-visitor data to return.
 *
 * Env:
 * - STATS_KEY: the password the /stats page asks for (at least 12 characters).
 * - VERCEL_ANALYTICS_TOKEN: a Vercel access token that can read the project.
 * - STATS_PROJECT_ID: the project id or name. Falls back to Vercel's own VERCEL_PROJECT_ID.
 * - STATS_TEAM_ID: optional. A `team_…` id or the team slug, when the project belongs to a team.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { rateKey } from './guard.js'

const API = 'https://api.vercel.com/v1/query/web-analytics'
const CACHE_MS = 10 * 60_000
const CONCURRENCY = 6
export const STATS_RANGES = [7, 30, 90] as const
export type StatsRange = (typeof STATS_RANGES)[number]

/** Wrong keys: after five in ten minutes, one address waits out the window, right key or not. */
const MAX_MISSES = 5
const MISS_WINDOW_MS = 10 * 60_000
const misses = new Map<string, number[]>()

function recentMisses(ip: string, now: number): number[] {
  const recent = (misses.get(ip) ?? []).filter((stamp) => now - stamp < MISS_WINDOW_MS)
  if (recent.length) misses.set(ip, recent)
  else misses.delete(ip)
  return recent
}

function noteMiss(ip: string, now: number): void {
  misses.set(ip, [...recentMisses(ip, now), now])
  if (misses.size > 2000) {
    const oldest = misses.keys().next().value
    if (oldest) misses.delete(oldest)
  }
}
const cache = new Map<string, { at: number; body: StatsData }>()

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>
type Env = Record<string, string | undefined>

export type StatsConfig = { key: string; token: string; projectId: string; teamId?: string; slug?: string }

export function statsConfig(env: Env = process.env): StatsConfig | null {
  const key = env.STATS_KEY?.trim() ?? ''
  const token = env.VERCEL_ANALYTICS_TOKEN?.trim() ?? ''
  const projectId = env.STATS_PROJECT_ID?.trim() || env.VERCEL_PROJECT_ID?.trim() || ''
  const team = env.STATS_TEAM_ID?.trim() ?? ''
  if (key.length < 12 || !token || !projectId) return null
  if (!team) return { key, token, projectId }
  return team.startsWith('team_') ? { key, token, projectId, teamId: team } : { key, token, projectId, slug: team }
}

export function resetStatsForTests(): void {
  misses.clear()
  cache.clear()
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}

export function keyMatches(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected))
}

/* ------------------------------------------------------------------ queries */

type Endpoint = 'visits/count' | 'visits/aggregate' | 'events/count' | 'events/aggregate'
type Query = { id: string; endpoint: Endpoint; by?: string[]; filter?: string; limit?: number }

const eventIs = (name: string) => `eventName eq '${name}'`

const dailyEvent = (id: string, name: string): Query => ({
  id,
  endpoint: 'events/aggregate',
  by: ['day'],
  filter: eventIs(name),
  limit: 100,
})

const eventProp = (id: string, name: string, prop: string, limit = 20): Query => ({
  id,
  endpoint: 'events/aggregate',
  by: [`eventData/${prop}`],
  filter: eventIs(name),
  limit,
})

export const STATS_QUERIES: readonly Query[] = [
  { id: 'totals', endpoint: 'visits/count' },
  { id: 'daily', endpoint: 'visits/aggregate', by: ['day'], limit: 100 },
  { id: 'referrers', endpoint: 'visits/aggregate', by: ['referrerHostname'], limit: 12 },
  { id: 'countries', endpoint: 'visits/aggregate', by: ['country'], limit: 12 },
  { id: 'devices', endpoint: 'visits/aggregate', by: ['deviceType'], limit: 6 },
  { id: 'os', endpoint: 'visits/aggregate', by: ['osName'], limit: 8 },
  { id: 'pages', endpoint: 'visits/aggregate', by: ['requestPath'], limit: 15 },
  { id: 'events', endpoint: 'events/aggregate', by: ['eventName'], limit: 100 },
  dailyEvent('editorDaily', 'editor_opened'),
  dailyEvent('photoDaily', 'photo_loaded'),
  dailyEvent('exportDaily', 'export_completed'),
  dailyEvent('returningDaily', 'returning_visit'),
  eventProp('tools', 'tool_used', 'tool', 40),
  eventProp('returning', 'returning_visit', 'days_since_first', 6),
  eventProp('visitType', 'editor_opened', 'visit_type', 4),
  eventProp('survey', 'survey_answered', 'use', 6),
  eventProp('referral', 'referral_answered', 'source', 14),
  eventProp('why', 'why_answered', 'choice', 8),
  eventProp('cloudAi', 'cloud_ai_answered', 'choice', 6),
  eventProp('cloudPlan', 'cloud_plan_answered', 'choice', 6),
  eventProp('fileTypes', 'photo_loaded', 'file_type', 8),
  eventProp('loadFailTypes', 'photo_load_failed', 'file_type', 10),
  eventProp('loadFailReasons', 'photo_load_failed', 'reason', 6),
  eventProp('exportFormats', 'export_completed', 'format', 8),
  eventProp('batchSizes', 'export_completed', 'batch_size', 6),
  eventProp('aiStarted', 'ai_feature_started', 'feature', 6),
  eventProp('ai', 'ai_feature_completed', 'feature', 6),
  eventProp('aiFailed', 'ai_feature_failed', 'feature', 6),
  eventProp('presets', 'preset_applied', 'kind', 6),
  eventProp('creator', 'creator_cta_click', 'source', 8),
  eventProp('proUnlock', 'pro_unlock_clicked', 'source', 6),
]

export function rangeFor(days: StatsRange, now: number): { since: string; until: string } {
  const today = new Date(now)
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - (days - 1) * 86_400_000
  return { since: new Date(start).toISOString(), until: new Date(now).toISOString() }
}

export function queryUrl(query: Query, config: StatsConfig, range: { since: string; until: string }): string {
  const params = new URLSearchParams({ projectId: config.projectId, since: range.since, until: range.until })
  if (config.teamId) params.set('teamId', config.teamId)
  if (config.slug) params.set('slug', config.slug)
  for (const dimension of query.by ?? []) params.append('by', dimension)
  if (query.limit) params.set('limit', String(query.limit))
  if (query.filter) params.set('filter', query.filter)
  return `${API}/${query.endpoint}?${params}`
}

/* ------------------------------------------------------------- normalizing */

export type Row = { name: string; count: number; visitors: number }
export type DayPoint = { date: string; count: number; visitors: number }

export type StatsData = {
  generatedAt: string
  days: StatsRange
  since: string
  until: string
  totals: { pageviews: number; visitors: number } | null
  daily: DayPoint[]
  editorDaily: DayPoint[]
  photoDaily: DayPoint[]
  exportDaily: DayPoint[]
  returningDaily: DayPoint[]
  lists: Record<string, Row[]>
  /** Query ids that failed, so the page can say which cards have no data. */
  missing: string[]
  /** Lists where every value came back empty, with the row's key shape, to fix the parser. */
  unreadable: Record<string, string>
}

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

/** Event rows carry `count`; visit rows carry `pageviews`. Both carry `visitors`. */
function counts(row: Record<string, unknown>): { count: number; visitors: number } {
  return { count: num(row.count ?? row.pageviews), visitors: num(row.visitors) }
}

function rowsOf(body: unknown): Record<string, unknown>[] {
  const data = (body as { data?: unknown } | null)?.data
  return Array.isArray(data) ? data.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object') : []
}

export function toDays(body: unknown): DayPoint[] {
  return rowsOf(body)
    .map((row) => ({ date: String(row.timestamp ?? '').slice(0, 10), ...counts(row) }))
    .filter((point) => /^\d{4}-\d{2}-\d{2}$/.test(point.date))
    .sort((a, b) => a.date.localeCompare(b.date))
}

const COUNT_KEYS = new Set(['count', 'visitors', 'pageviews', 'timestamp'])

function plain(value: unknown): string | null {
  if (typeof value === 'string') return value === '' ? null : value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return null
}

/**
 * The docs put the value under the dimension's head (`country`, `eventData`), but real answers for
 * `eventData/x` differ, so every plausible place is tried: `eventData/x`, `x`, `eventData` as text or
 * as an object holding `x`, then the row's only other text field.
 */
export function dimensionValue(row: Record<string, unknown>, dimension: string): string | null {
  const [head, prop] = dimension.split('/')
  for (const candidate of [row[dimension], prop ? row[prop] : undefined, row[head]]) {
    const text = plain(candidate)
    if (text !== null) return text
    if (prop && candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      const nested = plain((candidate as Record<string, unknown>)[prop])
      if (nested !== null) return nested
    }
  }
  const others = Object.entries(row).filter(([key]) => !COUNT_KEYS.has(key))
  for (const [, value] of others) {
    const text = plain(value)
    if (text !== null) return text
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const inner = Object.values(value as Record<string, unknown>).map(plain).find((v) => v !== null)
      if (inner) return inner
    }
  }
  return null
}

export function toRows(body: unknown, dimension: string): Row[] {
  return rowsOf(body)
    .map((row) => ({ name: dimensionValue(row, dimension) ?? '(none)', ...counts(row) }))
    .sort((a, b) => b.count - a.count)
}

/** Keys and value types of the first row, for lists whose values could not be read. No counts. */
export function rowShape(body: unknown): string {
  const row = rowsOf(body)[0]
  if (!row) return ''
  return Object.entries(row)
    .filter(([key]) => !COUNT_KEYS.has(key))
    .map(([key, value]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) return `${key}{${Object.keys(value).join(',')}}`
      return `${key}:${value === null ? 'null' : typeof value}`
    })
    .join(' ')
}

export function toTotals(body: unknown): { pageviews: number; visitors: number } | null {
  const data = (body as { data?: unknown } | null)?.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const record = data as Record<string, unknown>
  return { pageviews: num(record.pageviews), visitors: num(record.visitors) }
}

async function runAll<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++]
      await work(item)
    }
  })
  await Promise.all(workers)
}

export async function collectStats(
  config: StatsConfig,
  days: StatsRange,
  deps: { fetchImpl?: FetchImpl; now?: number } = {},
): Promise<StatsData | null> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const now = deps.now ?? Date.now()
  const range = rangeFor(days, now)
  const bodies = new Map<string, unknown>()
  const missing: string[] = []

  await runAll(STATS_QUERIES, CONCURRENCY, async (query) => {
    try {
      const response = await fetchImpl(queryUrl(query, config, range), {
        headers: { authorization: `Bearer ${config.token}`, accept: 'application/json' },
      })
      if (!response.ok) throw new Error(String(response.status))
      bodies.set(query.id, await response.json())
    } catch {
      missing.push(query.id)
    }
  })

  // Nothing came back: a wrong token or project, not a quiet week.
  if (missing.length === STATS_QUERIES.length) return null

  const lists: Record<string, Row[]> = {}
  const unreadable: Record<string, string> = {}
  for (const query of STATS_QUERIES) {
    if (query.endpoint !== 'visits/aggregate' && query.endpoint !== 'events/aggregate') continue
    const dimension = query.by?.[0]
    if (!dimension || dimension === 'day') continue
    const rows = toRows(bodies.get(query.id), dimension)
    lists[query.id] = rows
    if (rows.length > 1 && rows.every((row) => row.name === '(none)')) unreadable[query.id] = rowShape(bodies.get(query.id))
  }

  return {
    generatedAt: new Date(now).toISOString(),
    days,
    since: range.since,
    until: range.until,
    totals: toTotals(bodies.get('totals')),
    daily: toDays(bodies.get('daily')),
    editorDaily: toDays(bodies.get('editorDaily')),
    photoDaily: toDays(bodies.get('photoDaily')),
    exportDaily: toDays(bodies.get('exportDaily')),
    returningDaily: toDays(bodies.get('returningDaily')),
    lists,
    missing: missing.sort(),
    unreadable,
  }
}

/* ----------------------------------------------------------------- handler */

export type StatsError = 'unauthorized' | 'rate' | 'unavailable' | 'failed' | 'invalid'
export type StatsBody = { ok: true; stats: StatsData; cached: boolean } | { ok: false; error: StatsError }

function json(status: number, body: StatsBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex',
    },
  })
}

function bearer(request: Request): string {
  const header = request.headers.get('authorization') ?? ''
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
}

export async function handleStats(
  request: Request,
  deps: { fetchImpl?: FetchImpl; now?: () => number; env?: Env } = {},
): Promise<Response> {
  if (request.method !== 'GET') return json(405, { ok: false, error: 'invalid' })
  const now = deps.now?.() ?? Date.now()
  const config = statsConfig(deps.env ?? process.env)
  if (!config) return json(503, { ok: false, error: 'unavailable' })

  const ip = rateKey(request)
  if (recentMisses(ip, now).length >= MAX_MISSES) return json(429, { ok: false, error: 'rate' })
  const given = bearer(request)
  if (!given || !keyMatches(given, config.key)) {
    noteMiss(ip, now)
    return json(401, { ok: false, error: 'unauthorized' })
  }

  const url = new URL(request.url)
  const days = Number(url.searchParams.get('days') ?? 30)
  if (!STATS_RANGES.includes(days as StatsRange)) return json(400, { ok: false, error: 'invalid' })
  const range = days as StatsRange

  const hit = cache.get(String(range))
  if (hit && now - hit.at < CACHE_MS) return json(200, { ok: true, stats: hit.body, cached: true })

  const stats = await collectStats(config, range, { fetchImpl: deps.fetchImpl, now })
  if (!stats) return json(502, { ok: false, error: 'failed' })
  cache.set(String(range), { at: now, body: stats })
  return json(200, { ok: true, stats, cached: false })
}
