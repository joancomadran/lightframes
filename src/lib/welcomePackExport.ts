import { cubeFromEdits, xmpFromEdits } from './lookExport'
import { WELCOME_PACK_LOOKS, WELCOME_PACK_PRESETS } from './welcomePackPresets'
import { zipFiles } from './zip'

/** ZIP of the four welcome looks as .xmp + .cube, built on this device. */
export async function buildWelcomePackZip(): Promise<Blob> {
  const files: { name: string; data: Blob }[] = []
  for (const look of WELCOME_PACK_LOOKS) {
    const preset = WELCOME_PACK_PRESETS.find((item) => item.id === `welcome:${look.id}`)
    if (!preset) continue
    files.push({
      name: `${look.id}/${look.id}.xmp`,
      data: new Blob([xmpFromEdits(look.name, preset.edits)], { type: 'application/rdf+xml' }),
    })
    files.push({
      name: `${look.id}/${look.id}.cube`,
      data: new Blob([cubeFromEdits(look.name, preset.edits)], { type: 'text/plain' }),
    })
  }
  return zipFiles(files)
}
