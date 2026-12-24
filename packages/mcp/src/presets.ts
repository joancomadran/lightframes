import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { BUILTIN_PRESETS } from '../../../src/lib/builtinPresets.ts'
import { parseCubeLut } from '../../../src/lib/cubeLut.ts'
import { FREE_PACK_PRESETS } from '../../../src/lib/freePackPresets.ts'
import { extractXmpPresetName, parseXmpToEdits } from '../../../src/lib/xmpPreset.ts'
import {
  DEFAULT_EDITS,
  blendEdits,
  cloneEdits,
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

/** Same blend the editor uses: start from defaults, keep the photo's framing. */
export function applyPresetToEdits(current: EditParams, preset: Preset, intensity: number): EditParams {
  const amount = Math.min(100, Math.max(0, intensity)) / 100
  const blended = blendEdits(DEFAULT_EDITS, preset.edits, amount)
  blended.rotate = current.rotate
  blended.crop = cloneEdits(current).crop
  blended.heal = cloneEdits(current).heal
  blended.liquify = cloneEdits(current).liquify
  blended.background = { ...current.background }
  delete blended.lens
  delete blended.transform
  delete blended.lensBlur
  if (current.lens) blended.lens = { ...current.lens }
  if (current.transform) blended.transform = cloneEdits(current).transform
  if (current.lensBlur) blended.lensBlur = cloneEdits(current).lensBlur
  return blended
}
