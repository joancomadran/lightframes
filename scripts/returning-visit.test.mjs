import test from 'node:test'
import assert from 'node:assert/strict'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import {
  RETURNING_VISIT_STORAGE_KEY,
  calendarDaysBetween,
  daysSinceFirstBucket,
  localCalendarDay,
  currentVisitType,
  recordReturningVisit,
} from '../src/lib/returningVisit.ts'

function memory(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key, value) {
      data[key] = value
    },
  }
}

function capture() {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props: props ? { ...props } : undefined })
  })
  return events
}

test('calendar buckets stay on the four labels', () => {
  assert.equal(daysSinceFirstBucket(0), null)
  assert.equal(daysSinceFirstBucket(1), '1')
  assert.equal(daysSinceFirstBucket(2), '2-7')
  assert.equal(daysSinceFirstBucket(7), '2-7')
  assert.equal(daysSinceFirstBucket(8), '8-30')
  assert.equal(daysSinceFirstBucket(30), '8-30')
  assert.equal(daysSinceFirstBucket(31), '30+')
  assert.equal(daysSinceFirstBucket(400), '30+')
  assert.equal(calendarDaysBetween('2026-01-01', '2026-01-31'), 30)
  assert.equal(calendarDaysBetween('2026-03-01', '2026-03-31'), 30)
  assert.equal(localCalendarDay(new Date(2026, 10, 30)), '2026-11-30')
})

test('the first day only stores the date, and a later day fires once', () => {
  const events = capture()
  const store = memory()

  assert.equal(currentVisitType('2026-11-01', store), 'new')
  assert.equal(recordReturningVisit('2026-11-01', store), null)
  assert.equal(currentVisitType('2026-11-01', store), 'new')
  assert.deepEqual(JSON.parse(store.data[RETURNING_VISIT_STORAGE_KEY]), {
    first: '2026-11-01',
    last: '2026-11-01',
  })
  assert.equal(recordReturningVisit('2026-11-01', store), null)
  assert.equal(currentVisitType('2026-11-01', store), 'new')
  assert.equal(events.length, 0)

  assert.equal(currentVisitType('2026-11-02', store), 'returning')
  assert.equal(recordReturningVisit('2026-11-02', store), '1')
  assert.equal(currentVisitType('2026-11-02', store), 'returning')
  assert.equal(recordReturningVisit('2026-11-02', store), null)
  assert.equal(recordReturningVisit('2026-11-08', store), '2-7')
  assert.equal(recordReturningVisit('2026-12-01', store), '8-30')
  assert.equal(recordReturningVisit('2026-12-02', store), '30+')

  assert.deepEqual(events, [
    { name: 'returning_visit', props: { days_since_first: '1' } },
    { name: 'returning_visit', props: { days_since_first: '2-7' } },
    { name: 'returning_visit', props: { days_since_first: '8-30' } },
    { name: 'returning_visit', props: { days_since_first: '30+' } },
  ])
  for (const event of events) {
    assert.deepEqual(Object.keys(event.props), ['days_since_first'])
  }
  const stored = JSON.parse(store.data[RETURNING_VISIT_STORAGE_KEY])
  assert.deepEqual(stored, { first: '2026-11-01', last: '2026-12-02' })
  assert.equal(JSON.stringify(stored).includes('id'), false)
  setAnalyticsTransportForTests(null)
})

test('a clock step backwards and broken storage do not fire or throw', () => {
  const events = capture()
  const store = memory({
    [RETURNING_VISIT_STORAGE_KEY]: JSON.stringify({ first: '2026-11-10', last: '2026-11-10' }),
  })
  assert.equal(recordReturningVisit('2026-11-09', store), null)
  assert.equal(events.length, 0)
  assert.equal(JSON.parse(store.data[RETURNING_VISIT_STORAGE_KEY]).first, '2026-11-10')

  const corrupt = memory({ [RETURNING_VISIT_STORAGE_KEY]: '{' })
  assert.equal(recordReturningVisit('2026-11-01', corrupt), null)
  assert.deepEqual(JSON.parse(corrupt.data[RETURNING_VISIT_STORAGE_KEY]), {
    first: '2026-11-01',
    last: '2026-11-01',
  })
  assert.equal(events.length, 0)

  const blocked = {
    getItem() {
      return null
    },
    setItem() {
      throw new Error('blocked')
    },
  }
  assert.equal(recordReturningVisit('2026-11-01', blocked), null)
  assert.equal(recordReturningVisit('2026-11-01', null), null)
  setAnalyticsTransportForTests(null)
})
