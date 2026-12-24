import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { BUILTIN_PRESETS } from '../../../src/lib/builtinPresets.ts'
import { parseCubeLut } from '../../../src/lib/cubeLut.ts'
import { FREE_PACK_PRESETS } from '../../../src/lib/freePackPresets.ts'
import { extractXmpPresetName, parseXmpToEdits } from '../../../src/lib/xmpPreset.ts'
import {
  DEFAULT_EDITS,
  EDIT_SLIDERS,
  GRADE_ZONES,
  HSL_CHANNELS,
  blendEdits,
  cloneEdits,
  isNeutralToneCurve,
  type EditParams,
  type Preset,
} from '../../../src/types/edits.ts'

export type ListedPreset = {
  id: string
  name: string
  group: 'builtin' | 'cc0'
}

export function listBuiltInPresets(): ListedPreset[] {
  return [
    ...BUILTIN_PRESETS.map((preset) => ({ id: preset.id, name: preset.name, group: 'builtin' as const })),
    ...FREE_PACK_PRESETS.map((preset) => ({ id: preset.id, name: preset.name, group: 'cc0' as const })),
  ]
}

function findBuiltIn(idOrName: string): Preset | undefined {
  const needle = idOrName.trim().toLowerCase()
  const all = [...BUILTIN_PRESETS, ...FREE_PACK_PRESETS]
  return all.find(
    (preset) =>
      preset.id.toLowerCase() === needle ||
      preset.name.toLowerCase() === needle ||
      preset.id.toLowerCase() === `builtin:${needle}` ||
      preset.id.toLowerCase() === `freepack:${needle}`,
  )
}

export async function loadPreset(options: { id?: string; path?: string }): Promise<Preset> {
  if (options.path) {
    const text = await readFile(options.path, 'utf8')
    const ext = extname(options.path).toLowerCase()
    if (ext === '.cube') {
      const lut = parseCubeLut(text)
      const edits = cloneEdits(DEFAULT_EDITS)
      edits.lut = lut
      edits.lutMix = 1
      return {
        id: `file:${options.path}`,
        name: lut.title || options.path,
        edits,
        createdAt: new Date().toISOString(),
      }
    }
    if (ext === '.xmp') {
      return {
        id: `file:${options.path}`,
        name: extractXmpPresetName(text) || options.path,
        edits: parseXmpToEdits(text),
        createdAt: new Date().toISOString(),
      }
    }
    throw new Error(`Preset path must be a .xmp or .cube file (${options.path})`)
  }

  if (!options.id) throw new Error('apply_preset needs a preset id or a .xmp / .cube path')
  const found = findBuiltIn(options.id)
  if (!found) {
    throw new Error(
      `Unknown preset "${options.id}". Call list_presets, or pass a .xmp or .cube path.`,
    )
  }
  return found
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function keepFraming(target: EditParams, current: EditParams): EditParams {
  target.rotate = current.rotate
  target.crop = cloneEdits(current).crop
  target.heal = cloneEdits(current).heal
  target.liquify = cloneEdits(current).liquify
  target.background = { ...current.background }
  delete target.lens
  delete target.transform
  delete target.lensBlur
  if (current.lens) target.lens = { ...current.lens }
  if (current.transform) target.transform = cloneEdits(current).transform
  if (current.lensBlur) target.lensBlur = cloneEdits(current).lensBlur
  return target
}

/** Full-strength look with the preset stacked onto `base` slider values. */
function stackPresetOnto(base: EditParams, preset: Preset): EditParams {
  const target = cloneEdits(base)
  for (const slider of EDIT_SLIDERS) {
    const delta = preset.edits[slider.key] - DEFAULT_EDITS[slider.key]
    target[slider.key] = clamp(base[slider.key] + delta, slider.min, slider.max)
  }
  for (const channel of HSL_CHANNELS) {
    const from = base.hsl[channel.id]
    const add = preset.edits.hsl[channel.id]
    target.hsl[channel.id] = {
      hue: clamp(from.hue + add.hue, -100, 100),
      saturation: clamp(from.saturation + add.saturation, -100, 100),
      luminance: clamp(from.luminance + add.luminance, -100, 100),
    }
  }
  for (const zone of GRADE_ZONES) {
    const from = base.colorGrading[zone.id]
    const add = preset.edits.colorGrading[zone.id]
    target.colorGrading[zone.id] = {
      hue: add.saturation > 0 ? add.hue : from.hue,
      saturation: clamp(from.saturation + add.saturation, 0, 100),
      luminance: clamp(from.luminance + add.luminance, -100, 100),
    }
  }
  target.colorGrading.blending = clamp(
    base.colorGrading.blending + (preset.edits.colorGrading.blending - DEFAULT_EDITS.colorGrading.blending),
    0,
    100,
  )
  target.colorGrading.balance = clamp(
    base.colorGrading.balance + (preset.edits.colorGrading.balance - DEFAULT_EDITS.colorGrading.balance),
    -100,
    100,
  )
  if (!isNeutralToneCurve(preset.edits.toneCurve)) {
    target.toneCurve = cloneEdits(preset.edits).toneCurve
  }
  if (preset.edits.lut) {
    target.lut = cloneEdits(preset.edits).lut
    target.lutMix = preset.edits.lutMix ?? 1
  }
  return target
}

/**
 * Apply a preset on top of the current edits.
 * Default stacks the look so auto_edit corrections stay in place.
 * `reset: true` starts from default sliders first, matching the web editor.
 * Framing (rotate, crop, heal, liquify, background, lens) is always kept.
 */
export function applyPresetToEdits(
  current: EditParams,
  preset: Preset,
  intensity: number,
  reset = false,
): EditParams {
  const amount = Math.min(100, Math.max(0, intensity)) / 100
  const base = reset ? cloneEdits(DEFAULT_EDITS) : cloneEdits(current)
  const stacked = stackPresetOnto(base, preset)
  return keepFraming(blendEdits(base, stacked, amount), current)
}
