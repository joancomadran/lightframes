import pack from '../data/welcome-pack-looks.json' with { type: 'json' }
import type { Lang } from '../site/i18n'
import {
  DEFAULT_EDITS,
  cloneEdits,
  createDefaultColorGrading,
  type EditParams,
  type Preset,
} from '../types/edits'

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

export const WELCOME_PACK_LOOKS = pack.looks.map((look) => ({
  id: look.id,
  name: look.name,
  nameEs: look.nameEs,
  description: look.description,
  descriptionEs: look.descriptionEs,
  edits: look.edits,
}))

export const WELCOME_PACK_PRESETS: Preset[] = pack.looks.map((look) => ({
  id: `welcome:${look.id}`,
  name: look.name,
  edits: mergeEdits(look.edits),
  createdAt: '2027-01-02T00:00:00.000Z',
}))

export function isWelcomePackPreset(id: string): boolean {
  return id.startsWith('welcome:')
}

export function welcomePackPresetBySlug(slug: string): Preset | undefined {
  return WELCOME_PACK_PRESETS.find((preset) => preset.id === `welcome:${slug}`)
}

const WELCOME_PACK_NAME_ES = new Map(WELCOME_PACK_LOOKS.map((look) => [`welcome:${look.id}`, look.nameEs]))

export function welcomePackPresetLabel(preset: { id: string; name: string }, lang: Lang): string {
  if (lang === 'es') return WELCOME_PACK_NAME_ES.get(preset.id) ?? preset.name
  return preset.name
}
