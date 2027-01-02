import pack from '../data/film-pack-looks.json' with { type: 'json' }
import type { Lang } from '../site/i18n'
import {
  DEFAULT_EDITS,
  cloneEdits,
  createDefaultColorGrading,
  type EditParams,
  type Preset,
} from '../types/edits'

export type FilmPackGroup = 'warm' | 'cool' | 'portrait' | 'bw'

type PackLook = (typeof pack.looks)[number]

function mergeEdits(patch: PackLook['edits']): EditParams {
  const edits = cloneEdits(DEFAULT_EDITS)
  const { hsl, colorGrading, toneCurve, ...rest } = patch as PackLook['edits'] & {
    hsl?: Partial<EditParams['hsl']>
    colorGrading?: Partial<EditParams['colorGrading']>
    toneCurve?: EditParams['toneCurve']
  }
  Object.assign(edits, rest)
  if (hsl) {
    for (const key of Object.keys(hsl) as (keyof EditParams['hsl'])[]) {
      edits.hsl[key] = { ...edits.hsl[key], ...hsl[key]! }
    }
  }
  if (colorGrading) {
    edits.colorGrading = { ...createDefaultColorGrading(), ...edits.colorGrading, ...colorGrading }
    for (const zone of ['shadows', 'midtones', 'highlights', 'global'] as const) {
      if (colorGrading[zone]) {
        edits.colorGrading[zone] = { ...edits.colorGrading[zone], ...colorGrading[zone]! }
      }
    }
  }
  if (toneCurve) edits.toneCurve = toneCurve
  return edits
}

export const FILM_PACK_LOOKS = pack.looks.map((look) => ({
  id: look.id,
  name: look.name,
  nameEs: look.nameEs,
  group: look.group as FilmPackGroup,
  description: look.description,
  descriptionEs: look.descriptionEs,
  edits: look.edits,
}))

/** Same merge path as the free pack: JSON numbers become full editor presets. */
export const FILM_PACK_PRESETS: Preset[] = pack.looks.map((look) => ({
  id: `film:${look.id}`,
  name: look.name,
  edits: mergeEdits(look.edits),
  createdAt: '2027-01-02T00:00:00.000Z',
}))

export const FILM_PACK_GROUPS: FilmPackGroup[] = ['warm', 'cool', 'portrait', 'bw']

export function isFilmPackPreset(id: string): boolean {
  return id.startsWith('film:')
}

export function filmPackPresetBySlug(slug: string): Preset | undefined {
  return FILM_PACK_PRESETS.find((preset) => preset.id === `film:${slug}`)
}

const FILM_PACK_NAME_ES = new Map(FILM_PACK_LOOKS.map((look) => [`film:${look.id}`, look.nameEs]))

export function filmPackPresetLabel(preset: { id: string; name: string }, lang: Lang): string {
  if (lang === 'es') return FILM_PACK_NAME_ES.get(preset.id) ?? preset.name
  return preset.name
}

export function filmPackLooksInGroup(group: FilmPackGroup) {
  return FILM_PACK_LOOKS.filter((look) => look.group === group)
}
