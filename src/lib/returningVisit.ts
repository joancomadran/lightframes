import { trackReturningVisit, type DaysSinceFirst } from './analytics'
import type { KeyValueStore } from './starNudge'

/** First editor calendar day and the last day a visit was recorded. No id, no cookie. */
export const RETURNING_VISIT_STORAGE_KEY = 'lightframes:visits'

export type VisitType = 'new' | 'returning'

export type VisitRecord = {
  first: string
  last: string
}

const DAY_MS = 86_400_000

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/** Local calendar day, `YYYY-MM-DD`, with no time and no timezone name. */
export function localCalendarDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseCalendarDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

/** Whole local calendar days from `first` to `today`. Negative when `today` is earlier. */
export function calendarDaysBetween(first: string, today: string): number | null {
  const start = parseCalendarDay(first)
  const end = parseCalendarDay(today)
  if (!start || !end) return null
  return Math.round((end.getTime() - start.getTime()) / DAY_MS)
}

export function daysSinceFirstBucket(days: number): DaysSinceFirst | null {
  if (!Number.isFinite(days) || days < 1) return null
  if (days === 1) return '1'
  if (days <= 7) return '2-7'
  if (days <= 30) return '8-30'
  return '30+'
}

function readVisit(store: KeyValueStore): VisitRecord | null {
  try {
    const raw = store.getItem(RETURNING_VISIT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { first?: unknown; last?: unknown }
    if (typeof parsed.first !== 'string' || !parseCalendarDay(parsed.first)) return null
    const last = typeof parsed.last === 'string' && parseCalendarDay(parsed.last) ? parsed.last : ''
    return { first: parsed.first, last }
  } catch {
    return null
  }
}

/** `new` on the first calendar day, `returning` once a later day is on record. */
export function currentVisitType(
  today = localCalendarDay(new Date()),
  store: KeyValueStore | null = browserStore(),
): 'new' | 'returning' {
  try {
    if (!store || !parseCalendarDay(today)) return 'new'
    const current = readVisit(store)
    if (!current) return 'new'
    const days = calendarDaysBetween(current.first, today)
    if (days !== null && days >= 1) return 'returning'
    return 'new'
  } catch {
    return 'new'
  }
}

function writeVisit(store: KeyValueStore, record: VisitRecord): void {
  store.setItem(RETURNING_VISIT_STORAGE_KEY, JSON.stringify({ first: record.first, last: record.last }))
}

/**
 * Call once on editor load. The first calendar day only stores the date.
 * A later day fires `returning_visit` at most once, then moves `last` forward.
 */
export function recordReturningVisit(
  today = localCalendarDay(new Date()),
  store: KeyValueStore | null = browserStore(),
): DaysSinceFirst | null {
  try {
    if (!store || !parseCalendarDay(today)) return null
    const current = readVisit(store)
    if (!current) {
      writeVisit(store, { first: today, last: today })
      return null
    }
    if (current.last === today) return null
    const days = calendarDaysBetween(current.first, today)
    if (days === null) {
      writeVisit(store, { first: today, last: today })
      return null
    }
    if (days < 1) {
      writeVisit(store, { first: current.first, last: today })
      return null
    }
    const bucket = daysSinceFirstBucket(days)
    if (!bucket) return null
    writeVisit(store, { first: current.first, last: today })
    trackReturningVisit(bucket)
    return bucket
  } catch {
    return null
  }
}
