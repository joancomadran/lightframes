import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CREATOR_PREVIEW_PRESETS,
  creatorPreviewLabel,
  creatorPreviewSlug,
  hasPreviewLook,
  isCreatorPreviewPreset,
} from '../src/lib/creatorPreview.ts'
import { createPreset } from '../src/lib/presets.ts'
import { pasteGroups } from '../src/lib/pasteEdits.ts'
import { creatorSource } from '../src/lib/analytics.ts'
import { DEFAULT_EDITS, cloneEdits } from '../src/types/edits.ts'

test('preview looks are full edits with their own id prefix', () => {
  assert.ok(CREATOR_PREVIEW_PRESETS.length > 0)
  for (const preset of CREATOR_PREVIEW_PRESETS) {
    assert.ok(isCreatorPreviewPreset(preset.id))
    assert.equal(preset.edits.previewLook, undefined)
    assert.equal(typeof preset.edits.exposure, 'number')
    assert.ok(creatorPreviewSlug(preset.id).length > 0)
    assert.notEqual(creatorPreviewLabel(preset, 'es'), '')
  }
  assert.equal(isCreatorPreviewPreset('freepack:coastal-mist'), false)
})

test('a saved preset never keeps the preview mark', () => {
  const edits = { ...cloneEdits(DEFAULT_EDITS), previewLook: 'warm-film' }
  assert.equal(createPreset('Mine', edits).edits.previewLook, undefined)
})

test('cloning keeps the preview mark, so undo and session restore keep it', () => {
  const edits = { ...cloneEdits(DEFAULT_EDITS), previewLook: 'warm-film' }
  assert.equal(hasPreviewLook(cloneEdits(edits)), true)
  assert.equal(hasPreviewLook(DEFAULT_EDITS), false)
})

test('pasting tone or colour carries the mark; crop alone does not', () => {
  const source = { ...cloneEdits(DEFAULT_EDITS), exposure: 0.4, previewLook: 'teal-dusk' }
  const target = cloneEdits(DEFAULT_EDITS)
  assert.equal(pasteGroups(target, source, ['light']).previewLook, 'teal-dusk')
  assert.equal(pasteGroups(target, source, ['crop']).previewLook, undefined)
  assert.equal(pasteGroups(target, source, ['lens']).previewLook, undefined)
})

test('pasting from a clean photo keeps a mark the target already had', () => {
  const source = cloneEdits(DEFAULT_EDITS)
  const target = { ...cloneEdits(DEFAULT_EDITS), previewLook: 'nordic-matte' }
  assert.equal(pasteGroups(target, source, ['light']).previewLook, 'nordic-matte')
})

test('the new Creator sources are accepted', () => {
  assert.equal(creatorSource('presets'), 'presets')
  assert.equal(creatorSource('export_lock'), 'export_lock')
  assert.equal(creatorSource('nope'), 'direct')
})
