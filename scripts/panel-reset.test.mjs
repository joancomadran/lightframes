import test from 'node:test'
import assert from 'node:assert/strict'
import { PANEL_EDIT_KEYS, isPanelEdited, panelResetPatch } from '../src/lib/panelReset.ts'
import { DEFAULT_EDITS, cloneEdits, mergeEdits } from '../src/types/edits.ts'

test('a fresh photo has nothing to reset in any tool', () => {
  for (const panel of Object.keys(PANEL_EDIT_KEYS)) {
    assert.equal(isPanelEdited(panel, cloneEdits(DEFAULT_EDITS)), false, panel)
  }
})

test('each tool resets only its own edits', () => {
  const edits = mergeEdits(cloneEdits(DEFAULT_EDITS), {
    exposure: 1.2,
    grain: 30,
    rotate: 90,
    lens: { distortion: 20, chromaticAberration: 0, vignette: 0 },
    liquify: [{ id: 'a', mode: 'push', points: [], size: 0.1, strength: 0.5 }],
  })
  assert.equal(isPanelEdited('adjust', edits), true)
  assert.equal(isPanelEdited('effects', edits), true)
  assert.equal(isPanelEdited('crop', edits), true)
  assert.equal(isPanelEdited('geometry', edits), true)
  assert.equal(isPanelEdited('liquify', edits), true)
  assert.equal(isPanelEdited('color', edits), false)

  const afterAdjust = mergeEdits(edits, panelResetPatch('adjust'))
  assert.equal(afterAdjust.exposure, 0)
  assert.equal(afterAdjust.grain, 30)
  assert.equal(isPanelEdited('adjust', afterAdjust), false)

  for (const panel of ['effects', 'crop', 'geometry', 'liquify']) {
    const after = mergeEdits(edits, panelResetPatch(panel))
    assert.equal(isPanelEdited(panel, after), false, panel)
    assert.equal(after.exposure, 1.2, panel)
  }
})
