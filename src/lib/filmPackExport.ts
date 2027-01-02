/**
 * Film Pack files: Camera Raw .xmp presets and 33³ .cube LUTs, built from the
 * same look numbers the editor applies. Grain stays in the .xmp; a 3D LUT
 * cannot carry spatial grain.
 */
import { FILM_PACK_LOOKS, FILM_PACK_PRESETS } from './filmPackPresets'
import { zipFiles } from './zip'
import type { EditParams, HslChannel } from '../types/edits'

const HSL_XMP: { channel: HslChannel; hue: string; sat: string; lum: string }[] = [
  { channel: 'reds', hue: 'HueAdjustmentRed', sat: 'SaturationAdjustmentRed', lum: 'LuminanceAdjustmentRed' },
  { channel: 'oranges', hue: 'HueAdjustmentOrange', sat: 'SaturationAdjustmentOrange', lum: 'LuminanceAdjustmentOrange' },
  { channel: 'yellows', hue: 'HueAdjustmentYellow', sat: 'SaturationAdjustmentYellow', lum: 'LuminanceAdjustmentYellow' },
  { channel: 'greens', hue: 'HueAdjustmentGreen', sat: 'SaturationAdjustmentGreen', lum: 'LuminanceAdjustmentGreen' },
  { channel: 'aquas', hue: 'HueAdjustmentAqua', sat: 'SaturationAdjustmentAqua', lum: 'LuminanceAdjustmentAqua' },
  { channel: 'blues', hue: 'HueAdjustmentBlue', sat: 'SaturationAdjustmentBlue', lum: 'LuminanceAdjustmentBlue' },
  { channel: 'purples', hue: 'HueAdjustmentPurple', sat: 'SaturationAdjustmentPurple', lum: 'LuminanceAdjustmentPurple' },
  { channel: 'magentas', hue: 'HueAdjustmentMagenta', sat: 'SaturationAdjustmentMagenta', lum: 'LuminanceAdjustmentMagenta' },
]

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n))
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055
}

function applyCurve(value: number, points: { x: number; y: number }[]): number {
  const x = clamp01(value)
  if (points.length === 0) return x
  if (x <= points[0]!.x) return clamp01(points[0]!.y)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    if (x <= b.x) {
      const t = (x - a.x) / (b.x - a.x || 1)
      return clamp01(a.y + (b.y - a.y) * t)
    }
  }
  return clamp01(points[points.length - 1]!.y)
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return [h * 360, s, l]
}

function hueToRgb(p: number, q: number, t: number): number {
  let x = t
  if (x < 0) x += 1
  if (x > 1) x -= 1
  if (x < 1 / 6) return p + (q - p) * 6 * x
  if (x < 1 / 2) return q
  if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6
  return p
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hk = ((h % 360) + 360) % 360 / 360
  return [hueToRgb(p, q, hk + 1 / 3), hueToRgb(p, q, hk), hueToRgb(p, q, hk - 1 / 3)]
}

const HSL_CENTERS: Record<HslChannel, number> = {
  reds: 0,
  oranges: 30,
  yellows: 60,
  greens: 120,
  aquas: 180,
  blues: 240,
  purples: 280,
  magentas: 320,
}

function applyHsl(rgb: number[], hsl: EditParams['hsl']): number[] {
  const [h, s, l] = rgbToHsl(rgb[0]!, rgb[1]!, rgb[2]!)
  if (s < 0.02) return rgb
  let hueShift = 0
  let satShift = 0
  let lumShift = 0
  let weightSum = 0
  for (const channel of Object.keys(HSL_CENTERS) as HslChannel[]) {
    const band = hsl[channel]
    const delta = Math.abs(((h - HSL_CENTERS[channel] + 540) % 360) - 180)
    const weight = Math.max(0, 1 - delta / 40)
    if (weight <= 0) continue
    hueShift += band.hue * weight
    satShift += band.saturation * weight
    lumShift += band.luminance * weight
    weightSum += weight
  }
  if (weightSum === 0) return rgb
  const next = hslToRgb(
    h + hueShift / weightSum,
    clamp01(s * (1 + satShift / weightSum / 100)),
    clamp01(l + lumShift / weightSum / 200),
  )
  return next
}

function applySplitTone(rgb: number[], grading: EditParams['colorGrading']): number[] {
  const luma = 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!
  const zones: [EditParams['colorGrading']['shadows'], number][] = [
    [grading.shadows, luma < 0.4 ? 1 - luma / 0.4 : 0],
    [grading.midtones, luma > 0.25 && luma < 0.75 ? 1 - Math.abs(luma - 0.5) / 0.25 : 0],
    [grading.highlights, luma > 0.6 ? (luma - 0.6) / 0.4 : 0],
  ]
  const out = [...rgb]
  for (const [zone, weight] of zones) {
    if (!zone || zone.saturation <= 0 || weight <= 0) continue
    const hue = zone.hue * (Math.PI / 180)
    const sat = zone.saturation / 100
    const tint = [
      clamp01(0.5 + 0.5 * Math.cos(hue)),
      clamp01(0.5 + 0.5 * Math.cos(hue + (2 * Math.PI) / 3)),
      clamp01(0.5 + 0.5 * Math.cos(hue + (4 * Math.PI) / 3)),
    ]
    for (let i = 0; i < 3; i++) out[i] = clamp01(out[i]! + (tint[i]! - 0.5) * sat * weight * 0.32)
  }
  return out
}

/** Display-referred grade used for the .cube and for page stills. */
export function gradeFilmPixel(rgb: number[], edits: EditParams): number[] {
  let linear = rgb.map(srgbToLinear)
  if (edits.exposure) {
    const m = 2 ** edits.exposure
    linear = linear.map((c) => c * m)
  }
  const contrast = 1 + edits.contrast / 100
  linear = linear.map((c) => (c - 0.18) * contrast + 0.18)
  if (edits.highlights) {
    linear = linear.map((c) => (c > 0.5 ? c + (edits.highlights / 100) * (c - 0.5) * 0.55 : c))
  }
  if (edits.shadows) {
    linear = linear.map((c) => (c < 0.45 ? c + (edits.shadows / 100) * (0.45 - c) * 0.45 : c))
  }
  if (edits.whites) linear = linear.map((c) => c + (edits.whites / 100) * c * 0.12)
  if (edits.blacks) linear = linear.map((c) => c + (edits.blacks / 100) * (1 - c) * 0.08)
  // Match the editor white-balance stops so page stills and .cube files follow the same look.
  const temp = edits.temperature / 100
  const tintAmt = edits.tint / 100
  const wbR = 2 ** (0.4 * temp)
  const wbG = 2 ** (-0.3 * tintAmt)
  const wbB = 2 ** (-0.4 * temp)
  const wbNorm = 0.2126 * wbR + 0.7152 * wbG + 0.0722 * wbB
  linear = [linear[0]! * (wbR / wbNorm), linear[1]! * (wbG / wbNorm), linear[2]! * (wbB / wbNorm)]
  const sat = 1 + edits.saturation / 100
  const luma = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!
  linear = linear.map((c) => luma + (c - luma) * sat)
  if (edits.vibrance) {
    const vib = 1 + (edits.vibrance / 100) * 0.6
    const mid = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!
    linear = linear.map((c) => mid + (c - mid) * vib)
  }
  let srgb = linear.map((c) => clamp01(linearToSrgb(clamp01(c))))
  srgb = srgb.map((c) => applyCurve(c, edits.toneCurve.points))
  srgb = applyHsl(srgb, edits.hsl)
  srgb = applySplitTone(srgb, edits.colorGrading)
  // Soft shoulder so highlights roll off instead of clipping.
  return srgb.map((c) => clamp01(c < 0.92 ? c : 0.92 + (c - 0.92) * 0.55))
}

function xmpValue(n: number, digits = 0): string {
  return Number(n).toFixed(digits)
}

export function buildFilmPackXmp(name: string, edits: EditParams): string {
  const curve = edits.toneCurve.points
    .map((point) => `          <rdf:li>${Math.round(point.x * 255)}, ${Math.round(point.y * 255)}</rdf:li>`)
    .join('\n')
  const hsl = HSL_XMP.flatMap(({ channel, hue, sat, lum }) => {
    const band = edits.hsl[channel]
    if (!band.hue && !band.saturation && !band.luminance) return []
    return [
      `      crs:${hue}="${xmpValue(band.hue)}"`,
      `      crs:${sat}="${xmpValue(band.saturation)}"`,
      `      crs:${lum}="${xmpValue(band.luminance)}"`,
    ]
  }).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
      crs:PresetType="Normal"
      crs:Version="15.4"
      crs:ProcessVersion="11.0"
      crs:WhiteBalance="As Shot"
      crs:Exposure2012="${xmpValue(edits.exposure * 25, 2)}"
      crs:Contrast2012="${xmpValue(edits.contrast)}"
      crs:Highlights2012="${xmpValue(edits.highlights)}"
      crs:Shadows2012="${xmpValue(edits.shadows)}"
      crs:Whites2012="${xmpValue(edits.whites)}"
      crs:Blacks2012="${xmpValue(edits.blacks)}"
      crs:IncrementalTemperature="${xmpValue(edits.temperature)}"
      crs:IncrementalTint="${xmpValue(edits.tint)}"
      crs:Vibrance="${xmpValue(edits.vibrance)}"
      crs:Saturation="${xmpValue(edits.saturation)}"
      crs:Clarity2012="${xmpValue(edits.clarity)}"
      crs:Dehaze="${xmpValue(edits.dehaze)}"
      crs:Texture="${xmpValue(edits.texture)}"
      crs:Sharpness="${xmpValue(edits.sharpening)}"
      crs:LuminanceSmoothing="${xmpValue(edits.noiseReduction)}"
      crs:PostCropVignetteAmount="${xmpValue(edits.vignette)}"
      crs:GrainAmount="${xmpValue(edits.grain)}"
      crs:GrainSize="${xmpValue(edits.grainSize)}"
      crs:ColorGradeShadowHue="${xmpValue(edits.colorGrading.shadows.hue)}"
      crs:ColorGradeShadowSat="${xmpValue(edits.colorGrading.shadows.saturation)}"
      crs:ColorGradeMidtoneHue="${xmpValue(edits.colorGrading.midtones.hue)}"
      crs:ColorGradeMidtoneSat="${xmpValue(edits.colorGrading.midtones.saturation)}"
      crs:ColorGradeHighlightHue="${xmpValue(edits.colorGrading.highlights.hue)}"
      crs:ColorGradeHighlightSat="${xmpValue(edits.colorGrading.highlights.saturation)}"
      crs:ColorGradeBlending="${xmpValue(edits.colorGrading.blending)}"
      crs:SplitToningBalance="${xmpValue(edits.colorGrading.balance)}"
${hsl}
      crs:HasSettings="True">
      <crs:Name>${name}</crs:Name>
      <crs:ToneCurvePV2012>
        <rdf:Seq>
${curve}
        </rdf:Seq>
      </crs:ToneCurvePV2012>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
`
}

export function buildFilmPackCube(name: string, edits: EditParams): string {
  const size = 33
  const lines = [
    `# Lightframes Film Pack: ${name}`,
    `TITLE "${name}"`,
    `LUT_3D_SIZE ${size}`,
    '',
  ]
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const out = gradeFilmPixel([r / (size - 1), g / (size - 1), b / (size - 1)], edits)
        lines.push(`${out[0]!.toFixed(6)} ${out[1]!.toFixed(6)} ${out[2]!.toFixed(6)}`)
      }
    }
  }
  return `${lines.join('\n')}\n`
}

/** ZIP of every look as .xmp + .cube, built on this device. */
export async function buildFilmPackZip(): Promise<Blob> {
  const files: { name: string; data: Blob }[] = []
  for (const look of FILM_PACK_LOOKS) {
    const preset = FILM_PACK_PRESETS.find((item) => item.id === `film:${look.id}`)
    if (!preset) continue
    files.push({
      name: `${look.id}/${look.id}.xmp`,
      data: new Blob([buildFilmPackXmp(look.name, preset.edits)], { type: 'application/rdf+xml' }),
    })
    files.push({
      name: `${look.id}/${look.id}.cube`,
      data: new Blob([buildFilmPackCube(look.name, preset.edits)], { type: 'text/plain' }),
    })
  }
  return zipFiles(files)
}
