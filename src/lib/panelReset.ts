import { DEFAULT_EDITS, cloneEdits, type EditParams } from '../types/edits'
import type { PanelId } from '../hooks/useEditorSession'

/** The edits each tool owns. Presets touch everything, so they reset by removing the look instead. */
export const PANEL_EDIT_KEYS: Record<Exclude<PanelId, 'presets'>, (keyof EditParams)[]> = {
  adjust: [
    'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
    'temperature', 'tint', 'vibrance', 'saturation', 'texture', 'clarity', 'dehaze',
    'sharpening', 'noiseReduction', 'colorNoiseReduction',
  ],
  color: ['hsl', 'colorGrading'],
  effects: ['vignette', 'vignetteMidpoint', 'grain', 'grainSize'],
  curve: ['toneCurve'],
  crop: ['crop', 'rotate'],
  geometry: ['lens', 'transform'],
  heal: ['heal', 'background', 'lensBlur'],
  liquify: ['liquify'],
  local: ['localAdjustments'],
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** The patch that puts one tool's edits back to where a fresh photo starts. */
export function panelResetPatch(panel: Exclude<PanelId, 'presets'>): Partial<EditParams> {
  const defaults = cloneEdits(DEFAULT_EDITS)
  const patch: Partial<EditParams> = {}
  for (const key of PANEL_EDIT_KEYS[panel]) {
    ;(patch as Record<string, unknown>)[key] = defaults[key]
  }
  return patch
}

/** True when the tool holds anything a reset would undo. */
export function isPanelEdited(panel: Exclude<PanelId, 'presets'>, edits: EditParams): boolean {
  return PANEL_EDIT_KEYS[panel].some((key) => !same(edits[key], DEFAULT_EDITS[key]))
}
