import test from 'node:test'
import assert from 'node:assert/strict'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { STAR_NUDGE_STORAGE_KEY, subscribeStarNudge } from '../src/lib/starNudge.ts'
import {
  SURVEY_SNOOZE_MS,
  SURVEY_STORAGE_KEY,
  SURVEY_USES,
  answerSurvey,
  neverSurvey,
  noteExportDone,
  readSurvey,
  resetSurveyForTests,
  shouldShowSurvey,
  snoozeSurvey,
  subscribeSurvey,
  surveyUse,
} from '../src/lib/survey.ts'

function memory(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

function capture() {
  const events = []
  setAnalyticsTransportForTests((name, props) => events.push({ name, props: props ? { ...props } : undefined }))
  return events
}

const day = new Date('2026-12-13T12:00:00')

test('the first export asks, and the thank-you waits for a later export that day', () => {
  resetSurveyForTests()
  const events = capture()
  const store = memory()
  let surveys = 0
  let thanks = 0
  const offSurvey = subscribeSurvey(() => (surveys += 1))
  const offThanks = subscribeStarNudge(() => (thanks += 1))
  try {
    assert.equal(noteExportDone(store, day), true)
    assert.deepEqual([surveys, thanks], [1, 0])
    assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).exports, 1)
    assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).shownOn, undefined)

    // Same page load, not answered: no second ask; the thank-you gets this one.
    assert.equal(noteExportDone(store, day), false)
    assert.deepEqual([surveys, thanks], [1, 1])
    assert.equal(noteExportDone(store, day), false)
    assert.deepEqual([surveys, thanks], [1, 1])
    assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).exports, 3)
    assert.deepEqual(
      events.map((event) => event.name),
      ['survey_shown', 'star_nudge_shown'],
    )
  } finally {
    offSurvey()
    offThanks()
  }
})

test('unanswered, it asks again on the next page load', () => {
  resetSurveyForTests()
  capture()
  const store = memory()
  assert.equal(shouldShowSurvey(store, day.getTime()), true)
  noteExportDone(store, day)
  assert.equal(shouldShowSurvey(store, day.getTime()), false)
  resetSurveyForTests()
  assert.equal(shouldShowSurvey(store, day.getTime()), true)
})

test('"Not now" waits seven days; "never" and an answer end it', () => {
  const now = day.getTime()
  const events = capture()

  resetSurveyForTests()
  const later = memory()
  snoozeSurvey(later, now)
  assert.deepEqual(readSurvey(later), { status: 'later', until: now + SURVEY_SNOOZE_MS })
  assert.equal(shouldShowSurvey(later, now + SURVEY_SNOOZE_MS - 1), false)
  assert.equal(shouldShowSurvey(later, now + SURVEY_SNOOZE_MS), true)

  const never = memory()
  neverSurvey(never)
  assert.equal(never.data[SURVEY_STORAGE_KEY], '{"status":"never"}')
  assert.equal(shouldShowSurvey(never, now + 10 * SURVEY_SNOOZE_MS), false)

  const answered = memory()
  answerSurvey('social', answered)
  assert.equal(surveyUse(answered), 'social')
  // Closing the thank-you step afterwards does not turn the answer into a snooze.
  snoozeSurvey(answered, now)
  neverSurvey(answered)
  assert.deepEqual(readSurvey(answered), { status: 'answered', use: 'social' })
  assert.equal(shouldShowSurvey(answered, now + 10 * SURVEY_SNOOZE_MS), false)

  assert.deepEqual(events, [
    { name: 'survey_dismissed', props: { choice: 'later' } },
    { name: 'survey_dismissed', props: { choice: 'never' } },
    { name: 'survey_answered', props: { use: 'social' } },
  ])
})

test('a broken or unknown stored value asks again; blocked storage remembers for the page', () => {
  resetSurveyForTests()
  capture()
  assert.deepEqual(readSurvey(memory({ [SURVEY_STORAGE_KEY]: '{oops' })), { status: 'open' })
  assert.deepEqual(readSurvey(memory({ [SURVEY_STORAGE_KEY]: '{"status":"answered","use":"spy"}' })), { status: 'open' })

  const blocked = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
  answerSurvey('pro', blocked)
  assert.equal(surveyUse(blocked), 'pro')
  assert.equal(shouldShowSurvey(blocked, day.getTime()), false)
  resetSurveyForTests()
})

test('a throwing subscriber cannot break the export', () => {
  resetSurveyForTests()
  capture()
  const off = subscribeSurvey(() => {
    throw new Error('ui')
  })
  try {
    assert.equal(noteExportDone(memory(), day), true)
  } finally {
    off()
  }
})

test('every answer has copy in English and Spanish', () => {
  for (const lang of ['en', 'es']) {
    const copy = editorCopy(lang).survey
    for (const use of SURVEY_USES) assert.ok(copy.options[use], `${lang} ${use}`)
  }
  assert.equal(editorCopy('es').survey.question, '¿Para qué usas Lightframes?')
  assert.equal(editorCopy('es').survey.never, 'No volver a preguntar')
})
