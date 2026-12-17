import test from 'node:test'
import assert from 'node:assert/strict'
import {
  describeChange,
  formatSliderValue,
  isResetStep,
  jumpToState,
  photoTimeline,
} from '../src/lib/editHistory.ts'
import { DEFAULT_EDITS, cloneEdits, mergeEdits } from '../src/types/edits.ts'

const base = () => cloneEdits(DEFAULT_EDITS)
const at = (patch) => mergeEdits(base(), patch)

test('a photo timeline is its undo states, its edits now, then its redo states nearest first', () => {
  const s0 = base()
  const s1 = at({ exposure: 0.5 })
  const s2 = at({ exposure: 0.5, contrast: 20 })
  const s3 = at({ exposure: 0.5, contrast: 20, clarity: 10 })
  const other = { photoId: 'b', edits: at({ saturation: 40 }) }
  const past = [{ photoId: 'a', edits: s0 }, other, { photoId: 'a', edits: s1 }]
  // Undoing twice pushed s3 first, then s2: s2 is the nearest redo, on top.
  const future = [{ photoId: 'a', edits: s3 }]
  const timeline = photoTimeline(past, future, 'a', s2)
  assert.equal(timeline.current, 2)
  assert.deepEqual(timeline.states.map((s) => [s.exposure, s.contrast, s.clarity]), [
    [0, 0, 0],
    [0.5, 0, 0],
    [0.5, 20, 0],
    [0.5, 20, 10],
  ])
})

test('jumping back keeps later steps redoable and leaves other photos alone', () => {
  const s0 = base()
  const s1 = at({ exposure: 0.5 })
  const s2 = at({ exposure: 0.5, contrast: 20 })
  const other = { photoId: 'b', edits: at({ saturation: 40 }) }
  const past = [{ photoId: 'a', edits: s0 }, other, { photoId: 'a', edits: s1 }]
  const timeline = photoTimeline(past, [], 'a', s2)

  const back = jumpToState(past, [], 'a', timeline, 0)
  assert.equal(back.edits.exposure, 0)
  assert.deepEqual(back.past, [other])
  // Nearest state on top of the redo stack, so redo walks forward one step at a time.
  assert.deepEqual(back.future.map((e) => e.edits.exposure), [0.5, 0.5])
  assert.equal(back.future.at(-1).edits.contrast, 0)

  const again = photoTimeline(back.past, back.future, 'a', back.edits)
  assert.equal(again.current, 0)
  assert.equal(again.states.length, 3)

  const forward = jumpToState(back.past, back.future, 'a', again, 2)
  assert.equal(forward.edits.contrast, 20)
  assert.deepEqual(forward.future, [])
  assert.equal(forward.past.filter((e) => e.photoId === 'a').length, 2)
})

test('a step names the slider that moved, or every group that changed', () => {
  assert.deepEqual(describeChange(base(), at({ exposure: 0.35 })), [
    { kind: 'slider', key: 'exposure', value: 0.35 },
  ])
  const changes = describeChange(base(), at({ contrast: 10, rotate: 90 }))
  assert.deepEqual(
    changes.map((c) => c.key),
    ['contrast', 'rotate'],
  )
  assert.deepEqual(describeChange(base(), base()), [])
})

test('going back to the untouched original reads as a reset', () => {
  assert.equal(isResetStep(at({ exposure: 1 }), base()), true)
  assert.equal(isResetStep(base(), at({ exposure: 1 })), false)
})

test('slider values are signed where the slider goes both ways', () => {
  assert.equal(formatSliderValue('exposure', 0.35), '+0.35')
  assert.equal(formatSliderValue('contrast', -12), '-12')
  assert.equal(formatSliderValue('sharpening', 40), '40')
})
