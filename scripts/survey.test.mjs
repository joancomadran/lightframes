import test from 'node:test'
import assert from 'node:assert/strict'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { STAR_NUDGE_STORAGE_KEY, subscribeStarNudge } from '../src/lib/starNudge.ts'
import {
  SURVEY_SNOOZE_MS,
  SURVEY_STORAGE_KEY,
  SURVEY_USES,
  afterSurveyCloses,
  answerSurvey,
  dropAfterSurvey,
  neverSurvey,
  noteExportDone,
  readSurvey,
  resetSurveyForTests,
  shouldShowSurvey,
  snoozeSurvey,
  subscribeSurvey,
  surveyActive,
  surveyClosed,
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
    removeItem: (key) => {
      delete data[key]
    },
  }
}

function capture() {
  const events = []
  setAnalyticsTransportForTests((name, props) => events.push({ name, props: props ? { ...props } : undefined }))
  return events
}

const day = new Date('2026-12-13T12:00:00')

test('the first export brings the question, then the thank-you once the question closes', () => {
  resetSurveyForTests()
  const events = capture()
  const store = memory()
  const order = []
  const offSurvey = subscribeSurvey(() => order.push('survey'))
  const offThanks = subscribeStarNudge(() => afterSurveyCloses(() => order.push('thanks')))
  try {
    assert.equal(noteExportDone(store, day), true)
    assert.equal(surveyActive(), true)
    assert.deepEqual(order, ['survey'])
    surveyClosed()
    assert.equal(surveyActive(), false)
    assert.deepEqual(order, ['survey', 'thanks'])
    assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).exports, 1)

    // Same page load: no second question, and the thank-you already had its day.
    assert.equal(noteExportDone(store, day), false)
    surveyClosed()
    assert.deepEqual(order, ['survey', 'thanks'])
    assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).exports, 2)
    assert.deepEqual(
      events.map((event) => event.name),
      ['star_nudge_shown', 'survey_shown'],
    )
  } finally {
    offSurvey()
    offThanks()
  }
})

test('when the question shows the star and coffee itself, the waiting thank-you is dropped', () => {
  resetSurveyForTests()
  capture()
  let thanks = 0
  const off = subscribeStarNudge(() => afterSurveyCloses(() => (thanks += 1)))
  try {
    noteExportDone(memory(), day)
    dropAfterSurvey()
    surveyClosed()
    assert.equal(thanks, 0)
    assert.equal(surveyActive(), false)
  } finally {
    off()
  }
})

test('without the question, the thank-you opens straight away', () => {
  resetSurveyForTests()
  capture()
  const store = memory({ [SURVEY_STORAGE_KEY]: '{"status":"never"}' })
  let thanks = 0
  const off = subscribeStarNudge(() => afterSurveyCloses(() => (thanks += 1)))
  try {
    assert.equal(noteExportDone(store, day), false)
    assert.equal(thanks, 1)
  } finally {
    off()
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

test('optional thank-you answers are kept once, sent as the option only, and copied in both languages', async () => {
  const {
    WHY_CHOICES,
    WHY_STORAGE_KEY,
    CLOUD_AI_CHOICES,
    CLOUD_AI_STORAGE_KEY,
    CLOUD_PLAN_CHOICES,
    CLOUD_PLAN_STORAGE_KEY,
    answerWhy,
    answerCloudAi,
    answerCloudPlan,
    clearWhy,
    readWhy,
    readCloudAi,
    readCloudPlan,
  } = await import('../src/lib/survey.ts')
  resetSurveyForTests()
  const store = memory()
  const events = capture()
  answerWhy('local', store)
  answerCloudAi('local_only', store)
  answerCloudPlan('pay', store)
  assert.equal(store.data[WHY_STORAGE_KEY], 'local')
  assert.equal(store.data[CLOUD_AI_STORAGE_KEY], 'local_only')
  assert.equal(store.data[CLOUD_PLAN_STORAGE_KEY], 'pay')
  answerWhy('local', store)
  answerCloudAi('local_only', store)
  answerCloudPlan('pay', store)
  assert.deepEqual(events, [
    { name: 'why_answered', props: { choice: 'local' } },
    { name: 'cloud_ai_answered', props: { choice: 'local_only' } },
    { name: 'cloud_plan_answered', props: { choice: 'pay' } },
  ])
  assert.equal(readWhy(memory({ [WHY_STORAGE_KEY]: 'spy' })), undefined)
  assert.equal(readCloudAi(memory({ [CLOUD_AI_STORAGE_KEY]: 'maybe' })), undefined)
  assert.equal(readCloudPlan(memory({ [CLOUD_PLAN_STORAGE_KEY]: 'free' })), undefined)
  clearWhy(store)
  assert.equal(readWhy(store), undefined)
  assert.equal(store.data[WHY_STORAGE_KEY], undefined)
  for (const lang of ['en', 'es']) {
    const copy = editorCopy(lang).survey
    assert.ok(copy.whyLabel)
    assert.ok(copy.cloudAiLabel)
    assert.ok(copy.cloudPlanLabel)
    assert.ok(copy.optionalPlaceholder)
    for (const choice of WHY_CHOICES) assert.ok(copy.why[choice], `${lang} why ${choice}`)
    for (const choice of CLOUD_AI_CHOICES) assert.ok(copy.cloudAi[choice], `${lang} cloudAi ${choice}`)
    for (const choice of CLOUD_PLAN_CHOICES) assert.ok(copy.cloudPlan[choice], `${lang} cloudPlan ${choice}`)
  }
  assert.deepEqual([...CLOUD_PLAN_CHOICES], ['pay', 'none'])
  assert.equal(editorCopy('es').survey.cloudPlan.pay, 'Sí, lo pagaría (9,99 €/mes · 100 créditos)')
  assert.equal(editorCopy('es').survey.cloudPlan.none, 'No lo usaría')
  assert.equal(editorCopy('en').survey.cloudPlan.pay, "Yes, I'd pay for it (€9.99/mo · 100 credits)")
  assert.equal(editorCopy('en').survey.cloudPlan.none, "I wouldn't use it")
  assert.equal(editorCopy('es').survey.cloudPlan.monthly_150, undefined)
  assert.equal(editorCopy('en').survey.cloudPlan.monthly_200, undefined)
  assert.equal(editorCopy('es').survey.whyLabel, '¿Por qué elegiste Lightframes?')
  assert.equal(editorCopy('en').survey.whyLabel, 'Why did you choose Lightframes?')
  setAnalyticsTransportForTests(null)
})

test('how they heard about us is kept once, sent to analytics as the option only', async () => {
  const { REFERRAL_SOURCES, REFERRAL_STORAGE_KEY, answerReferral, readReferral } = await import('../src/lib/survey.ts')
  const store = memory()
  assert.equal(readReferral(store), undefined)
  const events = capture()
  answerReferral('claude', store)
  assert.equal(store.data[REFERRAL_STORAGE_KEY], 'claude')
  assert.equal(readReferral(store), 'claude')
  // Choosing the same option again does not count twice.
  answerReferral('claude', store)
  assert.deepEqual(events, [{ name: 'referral_answered', props: { source: 'claude' } }])
  assert.equal(readReferral(memory({ [REFERRAL_STORAGE_KEY]: 'myspace' })), undefined)
  for (const source of REFERRAL_SOURCES) {
    for (const lang of ['en', 'es']) assert.ok(editorCopy(lang).survey.referrals[source], `${lang} ${source}`)
  }
  setAnalyticsTransportForTests(null)
})
