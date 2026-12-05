import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILTIN_PRESETS } from '../src/lib/builtinPresets.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import {
  GUIDED_EXPORT_STORAGE_KEY,
  GUIDED_LOOK_SLUGS,
  hasCompletedFirstExport,
  markGuidedExportDone,
  shouldShowGuidedStep,
} from '../src/lib/guidedStep.ts'
import {
  setAnalyticsTransportForTests,
  trackGuidedExportClicked,
  trackGuidedLookApplied,
  trackGuidedStepDismissed,
  trackGuidedStepShown,
} from '../src/lib/analytics.ts'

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

test('the guide shows until the first successful export, then stays hidden', () => {
  const store = memory({
    'lightframes:visits': JSON.stringify({ first: '2026-01-01', last: '2026-01-08' }),
  })

  assert.equal(hasCompletedFirstExport(store), false)
  assert.equal(shouldShowGuidedStep(store), true)

  markGuidedExportDone(store)
  assert.equal(store.data[GUIDED_EXPORT_STORAGE_KEY], '1')
  assert.equal(hasCompletedFirstExport(store), true)
  assert.equal(shouldShowGuidedStep(store), false)
  assert.equal(store.data['lightframes:visits'], JSON.stringify({ first: '2026-01-01', last: '2026-01-08' }))

  // A later read of the same record (a reload) still hides the guide.
  const reloaded = memory({ [GUIDED_EXPORT_STORAGE_KEY]: store.data[GUIDED_EXPORT_STORAGE_KEY] })
  assert.equal(shouldShowGuidedStep(reloaded), false)
  assert.equal(hasCompletedFirstExport(reloaded), true)

  markGuidedExportDone(store)
  assert.equal(store.data[GUIDED_EXPORT_STORAGE_KEY], '1')
  assert.equal(Object.keys(store.data).length, 2)

  const blob = JSON.stringify(store.data)
  assert.equal(blob.includes('pagoda'), false)
  assert.equal(blob.includes('@'), false)
})

test('dismiss is not the export flag, and a broken store does not throw', () => {
  const store = memory({ 'lightframes:guided-dismiss': '1' })
  assert.equal(shouldShowGuidedStep(store), true)
  assert.equal(hasCompletedFirstExport(null), false)
  assert.doesNotThrow(() => markGuidedExportDone(null))

  const broken = {
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('denied')
    },
  }
  assert.equal(shouldShowGuidedStep(broken), true)
  assert.equal(hasCompletedFirstExport(broken), false)
  assert.doesNotThrow(() => markGuidedExportDone(broken))
  assert.equal(shouldShowGuidedStep(broken), true)
})

test('guided looks are four shipped presets', () => {
  assert.deepEqual(GUIDED_LOOK_SLUGS, ['warm-film', 'bright-airy', 'bw', 'moody-forest'])
  for (const slug of GUIDED_LOOK_SLUGS) {
    assert.ok(BUILTIN_PRESETS.some((preset) => preset.id === `builtin:${slug}`))
  }
})

test('guided events carry visit_type and device_type, and only known looks', () => {
  const events = capture()
  const original = globalThis.matchMedia
  globalThis.matchMedia = (query) => ({
    matches: String(query).includes('767'),
    media: String(query),
    addEventListener() {},
    removeEventListener() {},
  })
  try {
    trackGuidedStepShown()
    trackGuidedStepDismissed()
    trackGuidedExportClicked()
    for (const slug of GUIDED_LOOK_SLUGS) trackGuidedLookApplied(slug)
    trackGuidedLookApplied('infrared')
    trackGuidedLookApplied('IMG_1234.jpg')
  } finally {
    globalThis.matchMedia = original
  }

  assert.deepEqual(
    events.map((event) => event.name),
    [
      'guided_step_shown',
      'guided_step_dismissed',
      'guided_export_clicked',
      'guided_look_applied',
      'guided_look_applied',
      'guided_look_applied',
      'guided_look_applied',
    ],
  )
  assert.deepEqual(
    events.filter((event) => event.name === 'guided_look_applied').map((event) => event.props.look),
    [...GUIDED_LOOK_SLUGS],
  )
  for (const event of events) {
    assert.ok(event.props.visit_type === 'new' || event.props.visit_type === 'returning')
    assert.equal(event.props.device_type, 'mobile')
    const blob = JSON.stringify(event)
    assert.equal(blob.includes('IMG_1234'), false)
    assert.equal(blob.includes('pagoda'), false)
  }
})

test('guided events omit device_type when the browser cannot answer', () => {
  const events = capture()
  const original = globalThis.matchMedia
  globalThis.matchMedia = undefined
  try {
    trackGuidedStepShown()
  } finally {
    globalThis.matchMedia = original
  }
  assert.equal(events.length, 1)
  assert.equal(events[0].name, 'guided_step_shown')
  assert.ok(events[0].props.visit_type === 'new' || events[0].props.visit_type === 'returning')
  assert.equal('device_type' in events[0].props, false)
})

test('guided copy exists in English and Spanish without an em dash', () => {
  for (const lang of ['en', 'es']) {
    const guided = editorCopy(lang).guided
    const blob = JSON.stringify({
      title: guided.title,
      skip: guided.skip,
      export: guided.export,
      exportLabel: guided.exportLabel,
      warm: guided.apply(guided.warmName),
      bright: guided.apply(guided.brightName),
      bw: guided.apply(guided.bwName),
      moody: guided.apply(guided.moodyName),
      shorts: [guided.warm, guided.bright, guided.bw, guided.moody],
    })
    assert.equal(blob.includes('\u2014'), false)
    assert.equal(blob.includes('\u2013'), false)
    assert.ok(guided.title.length > 0)
    assert.ok(guided.skip.length > 0)
    assert.ok(guided.export.length > 0)
  }
  assert.equal(editorCopy('en').guided.export, 'Export')
  assert.equal(editorCopy('es').guided.export, 'Exportar')
  assert.match(editorCopy('es').guided.skip, /explorar/)
})
