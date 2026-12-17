import {
  EDIT_SLIDERS,
  cloneEdits,
  isNeutralEdits,
  type BasicEditKey,
  type EditParams,
} from '../types/edits'

/** One undo step: the photo's edits before the change. */
export type HistoryEntry = {
  photoId: string
  edits: EditParams
}

/** Every state one photo has been in this session, oldest first. */
export type HistoryTimeline = {
  states: EditParams[]
  /** Index of the state the photo shows now. */
  current: number
}

/**
 * The undo stack keeps one entry per step for every photo; the redo stack holds the states
 * undone, nearest on top. One photo's timeline is its undo entries, then its edits now, then
 * its redo entries from the nearest.
 */
export function photoTimeline(
  past: HistoryEntry[],
  future: HistoryEntry[],
  photoId: string,
  currentEdits: EditParams,
): HistoryTimeline {
  const before = past.filter((e) => e.photoId === photoId).map((e) => e.edits)
  const after = future
    .filter((e) => e.photoId === photoId)
    .map((e) => e.edits)
    .reverse()
  return { states: [...before, currentEdits, ...after], current: before.length }
}

/**
 * Move one photo to a state in its timeline. The states before it become its undo entries and
 * the states after it its redo entries, so ⌘Z and ⇧⌘Z keep walking the same list. Other photos'
 * entries stay where they are.
 */
export function jumpToState(
  past: HistoryEntry[],
  future: HistoryEntry[],
  photoId: string,
  timeline: HistoryTimeline,
  index: number,
): { past: HistoryEntry[]; future: HistoryEntry[]; edits: EditParams } {
  const { states } = timeline
  const target = Math.max(0, Math.min(states.length - 1, index))
  const entry = (edits: EditParams): HistoryEntry => ({ photoId, edits: cloneEdits(edits) })
  return {
    past: [...past.filter((e) => e.photoId !== photoId), ...states.slice(0, target).map(entry)],
    future: [
      ...future.filter((e) => e.photoId !== photoId),
      ...states
        .slice(target + 1)
        .reverse()
        .map(entry),
    ],
    edits: cloneEdits(states[target]),
  }
}

/** Settings that are not a single slider, named as a whole in the history list. */
export type EditGroup =
  | 'rotate'
  | 'crop'
  | 'hsl'
  | 'toneCurve'
  | 'colorGrading'
  | 'localAdjustments'
  | 'heal'
  | 'liquify'
  | 'background'
  | 'lut'
  | 'lens'
  | 'transform'
  | 'lensBlur'

export type EditChange =
  | { kind: 'slider'; key: BasicEditKey; value: number }
  | { kind: 'group'; key: EditGroup }

const GROUPS: EditGroup[] = [
  'rotate',
  'crop',
  'hsl',
  'toneCurve',
  'colorGrading',
  'localAdjustments',
  'heal',
  'liquify',
  'background',
  'lut',
  'lens',
  'transform',
  'lensBlur',
]

function sameGroup(a: EditParams, b: EditParams, key: EditGroup): boolean {
  if (key === 'lut') {
    // A LUT holds thousands of numbers: its size, title and strength tell two apart.
    return a.lut?.size === b.lut?.size && a.lut?.title === b.lut?.title && a.lutMix === b.lutMix
  }
  return JSON.stringify(a[key] ?? null) === JSON.stringify(b[key] ?? null)
}

/** What changed from one state to the next, sliders first in panel order. */
export function describeChange(from: EditParams, to: EditParams): EditChange[] {
  const changes: EditChange[] = []
  for (const slider of EDIT_SLIDERS) {
    if (from[slider.key] !== to[slider.key]) {
      changes.push({ kind: 'slider', key: slider.key, value: to[slider.key] })
    }
  }
  for (const key of GROUPS) {
    if (!sameGroup(from, to, key)) changes.push({ kind: 'group', key })
  }
  return changes
}

/** A step that takes an edited photo back to the untouched original. */
export function isResetStep(from: EditParams, to: EditParams): boolean {
  return !isNeutralEdits(from) && isNeutralEdits(to)
}

/** A slider value as the history list shows it: signed where the slider goes both ways. */
export function formatSliderValue(key: BasicEditKey, value: number): string {
  const slider = EDIT_SLIDERS.find((s) => s.key === key)
  const decimals = slider && slider.step < 1 ? 2 : 0
  const text = value.toFixed(decimals)
  return slider && slider.min < 0 && value > 0 ? `+${text}` : text
}
