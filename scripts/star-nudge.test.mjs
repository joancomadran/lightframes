import test from 'node:test'
import assert from 'node:assert/strict'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import {
  STAR_NUDGE_STORAGE_KEY,
  markStarNudgeOutcome,
  noteSuccessfulExport,
  donateHref,
  readStarNudge,
  starNudgeHref,
  subscribeStarNudge,
} from '../src/lib/starNudge.ts'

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

test('copy matches the English and Spanish thank-you modal', () => {
  assert.equal(editorCopy('en').starNudge.title, 'Enjoying Lightframes?')
  assert.equal(editorCopy('en').starNudge.action, 'Star on GitHub')
  assert.equal(editorCopy('en').starNudge.donate, 'Buy me a coffee')
  assert.equal(editorCopy('es').starNudge.title, '¿Te gusta Lightframes?')
  assert.equal(editorCopy('es').starNudge.action, 'Dar estrella en GitHub')
  assert.equal(editorCopy('es').starNudge.donate, 'Invítame a un café')
  assert.equal(starNudgeHref(), 'https://github.com/joancomadran/lightframes')
  assert.equal(donateHref(), 'https://buymeacoffee.com/devcoma')
})

test('the modal shows at most once per local day, whatever happened last time', () => {
  const events = capture()
  const store = memory()
  let shown = 0
  const unsubscribe = subscribeStarNudge(() => {
    shown += 1
  })
  const monday = new Date(2026, 11, 14, 9, 0)
  const mondayLate = new Date(2026, 11, 14, 23, 30)
  const tuesday = new Date(2026, 11, 15, 0, 5)
  const wednesday = new Date(2026, 11, 16, 12, 0)

  assert.equal(noteSuccessfulExport(store, monday), true)
  assert.equal(shown, 1)
  assert.deepEqual(readStarNudge(store), { exports: 1, outcome: 'shown', shownOn: '2026-12-14' })

  // Same day: counted, not shown, and the dismiss is kept.
  markStarNudgeOutcome('dismissed', store)
  assert.equal(noteSuccessfulExport(store, mondayLate), false)
  assert.equal(shown, 1)
  assert.deepEqual(readStarNudge(store), { exports: 2, outcome: 'dismissed', shownOn: '2026-12-14' })

  // A star click is treated like any other close: the next day shows it again.
  assert.equal(noteSuccessfulExport(store, tuesday), true)
  markStarNudgeOutcome('clicked', store)
  assert.equal(noteSuccessfulExport(store, tuesday), false)
  assert.equal(noteSuccessfulExport(store, wednesday), true)
  markStarNudgeOutcome('donated', store)
  assert.equal(shown, 3)
  assert.deepEqual(
    events.map((event) => event.name),
    ['star_nudge_shown', 'star_nudge_shown', 'star_nudge_clicked', 'star_nudge_shown', 'star_nudge_donate_clicked'],
  )
  const stored = JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY])
  assert.deepEqual(stored, { exports: 5, outcome: 'donated', shownOn: '2026-12-16' })

  unsubscribe()
  setAnalyticsTransportForTests(null)
})

test('a stored day that is not a date is ignored', () => {
  const store = memory({ [STAR_NUDGE_STORAGE_KEY]: JSON.stringify({ exports: 3, shownOn: 'yesterday' }) })
  assert.deepEqual(readStarNudge(store), { exports: 3 })
  assert.equal(noteSuccessfulExport(store, new Date(2026, 0, 2)), true)
})

test('a broken store or a throwing subscriber cannot escape the export', () => {
  const events = capture()
  const broken = {
    getItem() {
      return '{'
    },
    setItem() {
      throw new Error('quota')
    },
  }
  // No storage still shows the modal, once a day for this page load.
  assert.equal(noteSuccessfulExport(broken, new Date(2030, 0, 1)), true)
  assert.equal(noteSuccessfulExport(broken, new Date(2030, 0, 1, 18)), false)
  assert.equal(noteSuccessfulExport(null, new Date(2030, 0, 1, 19)), false)
  assert.equal(noteSuccessfulExport(null, new Date(2030, 0, 2)), true)

  const store = memory()
  const unsubscribe = subscribeStarNudge(() => {
    throw new Error('render failed')
  })
  assert.equal(noteSuccessfulExport(store, new Date(2030, 5, 1)), true)
  assert.doesNotThrow(() => noteSuccessfulExport(store, new Date(2030, 5, 2)))
  assert.equal(events[0]?.name, 'star_nudge_shown')
  unsubscribe()

  assert.doesNotThrow(() => markStarNudgeOutcome('clicked', broken))
  assert.equal(events.some((event) => event.name === 'star_nudge_clicked'), true)
  setAnalyticsTransportForTests(null)
})
