/**
 * Export the current look as a 33³ .cube LUT and a Lightroom-compatible .xmp.
 * The LUT carries global colour and tone only. Local masks, retouch, crop,
 * clarity, grain and other spatial tools are left out and named in the UI.
 */
import { bakeGlobalLookLut } from './imageProcessing'
import { editsToXmp } from './xmpPreset'
import { downloadBlob } from './files'
import {
  DEFAULT_EDITS,
  cloneEdits,
  createDefaultColorGrading,
  type EditParams,
  type Lut3D,
} from '../types/edits'

export const LOOK_LUT_SIZE = 33

/** Sliders a 3D LUT can carry: colour and tone, applied per pixel. */
export function lookEditsForLut(edits: EditParams): EditParams {
  const next = cloneEdits(DEFAULT_EDITS)
  next.exposure = edits.exposure
  next.contrast = edits.contrast
  next.highlights = edits.highlights
  next.shadows = edits.shadows
  next.whites = edits.whites
  next.blacks = edits.blacks
  next.temperature = edits.temperature
  next.tint = edits.tint
  next.vibrance = edits.vibrance
  next.saturation = edits.saturation
  next.hsl = cloneEdits(edits).hsl
  next.toneCurve = cloneEdits(edits).toneCurve
  next.colorGrading = edits.colorGrading ? cloneEdits(edits).colorGrading : createDefaultColorGrading()
  return next
}

export function cubeFromEdits(name: string, edits: EditParams): string {
  const lut = bakeGlobalLookLut(lookEditsForLut(edits), LOOK_LUT_SIZE)
  const safe = name.replace(/"/g, '')
  const lines = [
    `# Lightframes look: ${safe}`,
    `# Global colour and tone only. Local masks, retouch, crop, clarity, grain and vignette are not included.`,
    `TITLE "${safe}"`,
    `LUT_3D_SIZE ${lut.size}`,
    '',
  ]
  for (let i = 0; i < lut.data.length; i += 3) {
    lines.push(`${lut.data[i]!.toFixed(6)} ${lut.data[i + 1]!.toFixed(6)} ${lut.data[i + 2]!.toFixed(6)}`)
  }
  return `${lines.join('\n')}\n`
}

export function lutFromEdits(edits: EditParams): Lut3D {
  return bakeGlobalLookLut(lookEditsForLut(edits), LOOK_LUT_SIZE)
}

export function xmpFromEdits(name: string, edits: EditParams): string {
  return editsToXmp(name, edits)
}

function fileStem(name: string): string {
  return name.replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'look'
}

export function downloadLookCube(name: string, edits: EditParams): void {
  downloadBlob(new Blob([cubeFromEdits(name, edits)], { type: 'text/plain' }), `${fileStem(name)}.cube`)
}

export function downloadLookXmp(name: string, edits: EditParams): void {
  downloadBlob(new Blob([xmpFromEdits(name, edits)], { type: 'application/rdf+xml' }), `${fileStem(name)}.xmp`)
}
