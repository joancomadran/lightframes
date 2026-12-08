import looks from '../data/creator-preview-looks.json'
import type { Lang } from '../site/i18n'
import type { EditParams, Preset } from '../types/edits'
import { packLookEdits } from './freePackPresets'

/**
 * Creator Pack looks the editor lets people try on their own photo. Applying one marks the
 * photo's edits with `previewLook`; export stays blocked for that photo until the pack can be
 * unlocked. The values ship with the page, so this is a shop window, not protection.
 */
const PREFIX = 'creator:'

export const CREATOR_PREVIEW_PRESETS: Preset[] = looks.looks.map((look) => ({
  id: `${PREFIX}${look.id}`,
  name: look.name,
  edits: packLookEdits(look.edits),
  createdAt: '2026-12-08T00:00:00.000Z',
}))

export function isCreatorPreviewPreset(id: string): boolean {
  return id.startsWith(PREFIX)
}

/** The look slug stored on a photo's edits, from a preset id. */
export function creatorPreviewSlug(id: string): string {
  return id.slice(PREFIX.length)
}

const NAME_ES = new Map(looks.looks.map((look) => [`${PREFIX}${look.id}`, look.nameEs]))

export function creatorPreviewLabel(preset: { id: string; name: string }, lang: Lang): string {
  if (lang === 'es') return NAME_ES.get(preset.id) ?? preset.name
  return preset.name
}

export function hasPreviewLook(edits: Pick<EditParams, 'previewLook'>): boolean {
  return typeof edits.previewLook === 'string' && edits.previewLook.length > 0
}
