import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_EDITS, cloneEdits } from '../src/types/edits.ts'
import { createPreset, isLightframesPresetBackup, parsePresetJson, presetToJson, presetsBackupJson } from '../src/lib/presets.ts'
import {
  INSTALL_DISMISS_MS,
  INSTALL_NUDGE_KEY,
  clientMayEvictSiteData,
  dismissInstallNudge,
  noteExportForInstall,
  readInstallNudge,
  reduceSavedNotice,
  relativeEdited,
  shouldOfferInstall,
} from '../src/lib/savedWork.ts'
import {
  setAnalyticsTransportForTests,
  trackContinueCardContinue,
  trackContinueCardFresh,
  trackContinueCardShown,
  trackInstallPromptShown,
  trackPresetsBackupExported,
  trackPresetsBackupImported,
  trackSavedNoticeShown,
} from '../src/lib/analytics.ts'

const STAR_KEY = 'lightframes:star-nudge'

function memory(initial = {}) {
  const data = { ...initial }
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key, value) {
      data[key] = String(value)
    },
    data,
  }
}

function capture() {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props: props ? { ...props } : undefined })
  })
  return events
}

test('the install card waits for the second export, then respects a 30 day dismiss', () => {
  const store = memory()
  const start = Date.parse('2026-06-01T12:00:00.000Z')
  const offer = { now: start, supported: true, standalone: false }

  const first = noteExportForInstall(store)
  assert.equal(first.exports, 1)
  assert.equal(shouldOfferInstall(first, offer), false)

  const second = noteExportForInstall(store)
  assert.equal(second.exports, 2)
  assert.equal(shouldOfferInstall(second, offer), true)
  assert.equal(shouldOfferInstall(readInstallNudge(store), offer), true)

  assert.equal(shouldOfferInstall(second, { ...offer, standalone: true }), false)
  assert.equal(shouldOfferInstall(second, { ...offer, supported: false }), false)

  dismissInstallNudge(store, start)
  const dismissed = readInstallNudge(store)
  assert.equal(dismissed.exports, 2)
  assert.equal(shouldOfferInstall(dismissed, offer), false)
  assert.equal(shouldOfferInstall(dismissed, { ...offer, now: start + INSTALL_DISMISS_MS - 1 }), false)
  assert.equal(shouldOfferInstall(dismissed, { ...offer, now: start + INSTALL_DISMISS_MS }), true)

  noteExportForInstall(store)
  assert.equal(shouldOfferInstall(readInstallNudge(store), offer), false)
  assert.equal(store.getItem(STAR_KEY), null)
  assert.match(store.getItem(INSTALL_NUDGE_KEY), /"exports":3/)
})

test('a corrupt install record does not throw or show the card', () => {
  const store = memory({ [INSTALL_NUDGE_KEY]: '{not json' })
  assert.deepEqual(readInstallNudge(store), { exports: 0 })
  const next = noteExportForInstall(store)
  assert.equal(next.exports, 1)
  assert.equal(shouldOfferInstall(next, { now: 0, supported: true, standalone: false }), false)
  assert.equal(shouldOfferInstall({ exports: 4, dismissedAt: Number.NaN }, { now: 10, supported: true, standalone: false }), false)
})

test('a preset backup is the JSON array, not one preset or an XMP', () => {
  const warm = cloneEdits(DEFAULT_EDITS)
  warm.exposure = 0.4
  const harbor = createPreset('Harbor', warm)
  const backup = presetsBackupJson([harbor])
  assert.equal(isLightframesPresetBackup(backup), true)
  assert.equal(isLightframesPresetBackup(presetToJson(harbor)), false)
  assert.equal(isLightframesPresetBackup('[]'), false)
  assert.equal(isLightframesPresetBackup('<x:xmpmeta xmlns:crs="urn:crs"></x:xmpmeta>'), false)
  assert.equal(isLightframesPresetBackup('LUT_3D_SIZE 2\n0 0 0\n1 1 1\n'), false)
  assert.equal(isLightframesPresetBackup('{'), false)
})

test('the save notice mentions photos only after a session that stored them', () => {
  const closed = { open: false, photos: false, recorded: false }
  assert.deepEqual(reduceSavedNotice(closed, false), { open: true, photos: false })
  assert.deepEqual(reduceSavedNotice({ open: true, photos: false, recorded: false }, true), {
    open: true,
    photos: true,
  })
  assert.equal(reduceSavedNotice({ open: true, photos: true, recorded: false }, false), null)
  assert.equal(reduceSavedNotice({ open: false, photos: false, recorded: true }, true), null)
})

test('preset backup JSON round trips without dropping edits', () => {
  const warm = cloneEdits(DEFAULT_EDITS)
  warm.exposure = 0.4
  warm.contrast = 12
  const cool = cloneEdits(DEFAULT_EDITS)
  cool.temperature = -15
  const presets = [createPreset('Harbor', warm), createPreset('Shade', cool)]
  const json = presetsBackupJson(presets)
  const back = parsePresetJson(json)

  assert.equal(back.length, 2)
  assert.deepEqual(
    back.map((preset) => preset.name),
    ['Harbor', 'Shade'],
  )
  assert.deepEqual(
    back.map((preset) => preset.id),
    presets.map((preset) => preset.id),
  )
  assert.equal(back[0].edits.exposure, 0.4)
  assert.equal(back[0].edits.contrast, 12)
  assert.equal(back[1].edits.temperature, -15)
  assert.equal(back[0].edits.heal.length, 0)
  assert.equal(json.includes('Harbor'), true)
  assert.throws(() => parsePresetJson('[]'))
})

test('relative time and the 7 day storage warning stay coarse', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z')
  assert.equal(relativeEdited(new Date(now - 20_000).toISOString(), now, 'en'), 'just now')
  assert.equal(relativeEdited(new Date(now - 60_000).toISOString(), now, 'en'), '1 min ago')
  assert.equal(relativeEdited(new Date(now - 2 * 60 * 60_000).toISOString(), now, 'en'), '2 hours ago')
  assert.equal(relativeEdited(new Date(now - 60 * 60_000).toISOString(), now, 'es'), 'hace 1 hora')
  assert.equal(relativeEdited(new Date(now - 26 * 60 * 60_000).toISOString(), now, 'en'), 'yesterday')
  assert.equal(relativeEdited(new Date(now - 3 * 24 * 60 * 60_000).toISOString(), now, 'es'), 'hace 3 días')
  assert.equal(relativeEdited('not-a-date', now, 'en'), 'edited earlier')

  const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
  const chrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  assert.equal(clientMayEvictSiteData({ userAgent: safari, maxTouchPoints: 0, standalone: false }), true)
  assert.equal(clientMayEvictSiteData({ userAgent: safari, maxTouchPoints: 0, standalone: true }), false)
  assert.equal(clientMayEvictSiteData({ userAgent: chrome, maxTouchPoints: 0, standalone: false }), false)
  assert.equal(clientMayEvictSiteData({ userAgent: iphone, maxTouchPoints: 5, standalone: false }), true)
  assert.equal(clientMayEvictSiteData({ userAgent: iphone, maxTouchPoints: 5, standalone: true }), false)
  assert.equal(
    clientMayEvictSiteData({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      maxTouchPoints: 5,
      standalone: false,
    }),
    true,
  )
})

test('saved-work events carry visit_type and no file names', () => {
  const events = capture()
  trackContinueCardShown()
  trackContinueCardContinue()
  trackContinueCardFresh()
  trackPresetsBackupExported()
  trackPresetsBackupImported()
  trackSavedNoticeShown()
  trackInstallPromptShown('post_export')
  trackInstallPromptShown('post_export')
  trackInstallPromptShown()

  const names = events.map((event) => event.name)
  assert.deepEqual(names, [
    'continue_card_shown',
    'continue_card_continue',
    'continue_card_fresh',
    'presets_backup_exported',
    'presets_backup_imported',
    'saved_notice_shown',
    'install_prompt_shown',
    'install_prompt_shown',
  ])
  for (const event of events.slice(0, 6)) {
    assert.deepEqual(Object.keys(event.props), ['visit_type'])
    assert.ok(event.props.visit_type === 'new' || event.props.visit_type === 'returning')
  }
  assert.equal(events[6].props.source, 'post_export')
  assert.ok(events[6].props.visit_type === 'new' || events[6].props.visit_type === 'returning')
  assert.equal(events[7].props, undefined)
  const blob = JSON.stringify(events)
  assert.equal(blob.includes('.jpg'), false)
  assert.equal(blob.includes('Harbor'), false)
})
