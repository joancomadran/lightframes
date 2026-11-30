import test from 'node:test'
import assert from 'node:assert/strict'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import {
  STAR_NUDGE_STORAGE_KEY,
  markStarNudgeOutcome,
  noteSuccessfulExport,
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

test('copy matches the English and Spanish star nudge', () => {
  assert.equal(
    editorCopy('en').starNudge.message,
    "Enjoying Lightframes? It's free and open source. A star on GitHub helps a lot.",
  )
  assert.equal(editorCopy('en').starNudge.action, 'Star on GitHub')
  assert.equal(
    editorCopy('es').starNudge.message,
    '¿Te gusta Lightframes? Es gratis y open source. Una estrella en GitHub ayuda mucho.',
  )
  assert.equal(editorCopy('es').starNudge.action, 'Dar estrella en GitHub')
  assert.equal(starNudgeHref(), 'https://github.com/joancomadran/lightframes')
})

test('the card waits for the second successful export and shows once', () => {
  const events = capture()
  const store = memory()
  let shown = 0
  const unsubscribe = subscribeStarNudge(() => {
    shown += 1
  })

  assert.equal(noteSuccessfulExport(store), false)
  assert.equal(shown, 0)
  assert.deepEqual(readStarNudge(store), { exports: 1 })
  assert.equal(events.length, 0)

  assert.equal(noteSuccessfulExport(store), true)
  assert.equal(shown, 1)
  assert.deepEqual(events, [{ name: 'star_nudge_shown', props: undefined }])
  assert.equal(JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY]).outcome, 'shown')

  assert.equal(noteSuccessfulExport(store), false)
  assert.equal(shown, 1)
  assert.equal(events.length, 1)

  markStarNudgeOutcome('dismissed', store)
  assert.equal(noteSuccessfulExport(store), false)
  assert.equal(readStarNudge(store).outcome, 'dismissed')
  assert.equal(events.length, 1)

  markStarNudgeOutcome('clicked', store)
  assert.equal(noteSuccessfulExport(store), false)
  assert.deepEqual(events, [
    { name: 'star_nudge_shown', props: undefined },
    { name: 'star_nudge_clicked', props: undefined },
  ])
  const stored = JSON.parse(store.data[STAR_NUDGE_STORAGE_KEY])
  assert.equal(stored.exports, 2)
  assert.equal(stored.outcome, 'clicked')
  assert.equal(Object.keys(stored).sort().join(','), 'exports,outcome')

  unsubscribe()
  setAnalyticsTransportForTests(null)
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
  assert.equal(noteSuccessfulExport(store), false)
  assert.doesNotThrow(() => noteSuccessfulExport(store))
  assert.equal(events[0]?.name, 'star_nudge_shown')
  unsubscribe()

  assert.doesNotThrow(() => markStarNudgeOutcome('clicked', broken))
  assert.equal(events.some((event) => event.name === 'star_nudge_clicked'), true)
  setAnalyticsTransportForTests(null)
})
