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

test('the modal shows after the first successful export, once', () => {
  const events = capture()
  const store = memory()
  let shown = 0
  const unsubscribe = subscribeStarNudge(() => {
    shown += 1
  })

  assert.equal(noteSuccessfulExport(store), true)
  assert.equal(shown, 1)
  assert.deepEqual(events, [{ name: 'star_nudge_shown', props: undefined }])
  assert.deepEqual(readStarNudge(store), { exports: 1, outcome: 'shown' })

  assert.equal(noteSuccessfulExport(store), false)
  assert.equal(shown, 1)
  assert.equal(events.length, 1)

  markStarNudgeOutcome('dismissed', store)
  assert.equal(noteSuccessfulExport(store), false)
  assert.equal(readStarNudge(store).outcome, 'dismissed')
  assert.equal(events.length, 1)

  markStarNudgeOutcome('clicked', store)
  assert.equal(noteSuccessfulExport(store), false)
  markStarNudgeOutcome('donated', store)
  assert.equal(noteSuccessfulExport(store), false)
  assert.deepEqual(events, [
    { name: 'star_nudge_shown', props: undefined },
    { name: 'star_nudge_clicked', props: undefined },
    { name: 'star_nudge_donate_clicked', props: undefined },
  ])
  const stored = JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY])
  assert.equal(stored.exports, 1)
  assert.equal(stored.outcome, 'donated')
  assert.equal(Object.keys(stored).sort().join(','), 'exports,outcome')

  unsubscribe()
  setAnalyticsTransportForTests(null)
})

test('a device that counted one export under the old rule still gets the modal once', () => {
  const store = memory({ [STAR_NUDGE_STORAGE_KEY]: JSON.stringify({ exports: 1 }) })
  assert.equal(noteSuccessfulExport(store), true)
  assert.equal(noteSuccessfulExport(store), false)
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
  assert.equal(noteSuccessfulExport(broken), false)
  assert.equal(noteSuccessfulExport(null), false)

  const store = memory()
  const unsubscribe = subscribeStarNudge(() => {
    throw new Error('render failed')
  })
  assert.equal(noteSuccessfulExport(store), true)
  assert.doesNotThrow(() => noteSuccessfulExport(store))
  assert.equal(events[0]?.name, 'star_nudge_shown')
  unsubscribe()

  assert.doesNotThrow(() => markStarNudgeOutcome('clicked', broken))
  assert.equal(events.some((event) => event.name === 'star_nudge_clicked'), true)
  setAnalyticsTransportForTests(null)
})
