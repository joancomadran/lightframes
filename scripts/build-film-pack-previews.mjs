#!/usr/bin/env node
/**
 * Renders Film Pack stills for the free-presets page and a before/after grid
 * for review. Uses the same grade as the downloadable .cube files, then adds
 * the spatial grain, clarity and vignette the editor applies on top.
 *
 * Warm looks use the pagoda, cool looks use the coast or the night opera,
 * portrait looks use the CC0 portrait sample.
 */
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILM_PACK_PRESETS } from '../src/lib/filmPackPresets.ts'
import { gradeFilmPixel } from '../src/lib/filmPackExport.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const THUMBS = join(root, 'public/site/looks/film-pack')
const sharp = (await import('sharp')).default

const SAMPLES = {
  pagoda: join(root, 'public/samples/pagoda.jpg'),
  apostles: join(root, 'public/samples/twelve-apostles.jpg'),
  opera: join(root, 'public/samples/opera-night.jpg'),
  portrait: join(root, 'public/site/looks/film-pack/samples/portrait.jpg'),
}

/** Which sample each look is shown on. */
const LOOK_SAMPLE = {
  'honey-negative': 'pagoda',
  'amber-lantern': 'pagoda',
  'copper-afternoon': 'pagoda',
  'north-window': 'apostles',
  'tide-glass': 'apostles',
  'winter-plate': 'apostles',
  'soft-linen': 'portrait',
  'quiet-rouge': 'portrait',
  'studio-veil': 'portrait',
  'graphite-print': 'pagoda',
  'matte-silver': 'apostles',
  'night-charcoal': 'opera',
}

mkdirSync(THUMBS, { recursive: true })

function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function applyClarity(buf, width, height, clarity) {
  if (!clarity) return buf
  const out = Buffer.from(buf)
  const radius = 1
  const amount = Math.min(0.55, Math.abs(clarity) / 100)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = Math.min(height - 1, Math.max(0, y + dy))
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = Math.min(width - 1, Math.max(0, x + dx))
          const i = (yy * width + xx) * 3
          r += buf[i]
          g += buf[i + 1]
          b += buf[i + 2]
          n++
        }
      }
      const i = (y * width + x) * 3
      const mix = clarity < 0 ? amount : -amount
      out[i] = Math.round(buf[i] + (r / n - buf[i]) * mix)
      out[i + 1] = Math.round(buf[i + 1] + (g / n - buf[i + 1]) * mix)
      out[i + 2] = Math.round(buf[i + 2] + (b / n - buf[i + 2]) * mix)
    }
  }
  return out
}

function applyGrain(buf, width, height, amount, size) {
  if (!amount) return buf
  const out = Buffer.from(buf)
  const scale = Math.max(1, Math.round((size || 25) / 14))
  const strength = (amount / 100) * 38
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3
      const luma = (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2]) / 255
      const mid = 1 - Math.abs(luma - 0.5) * 1.2
      const n = (hash(Math.floor(x / scale), Math.floor(y / scale)) - 0.5) * strength * Math.max(0.25, mid)
      out[i] = Math.max(0, Math.min(255, Math.round(out[i] + n)))
      out[i + 1] = Math.max(0, Math.min(255, Math.round(out[i + 1] + n)))
      out[i + 2] = Math.max(0, Math.min(255, Math.round(out[i + 2] + n)))
    }
  }
  return out
}

function applyVignette(buf, width, height, vignette) {
  if (!vignette) return buf
  const out = Buffer.from(buf)
  const cx = (width - 1) / 2
  const cy = (height - 1) / 2
  const max = Math.hypot(cx, cy)
  const strength = vignette / 100
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.hypot(x - cx, y - cy) / max
      const falloff = Math.max(0, (d - 0.35) / 0.65)
      const gain = 1 + strength * falloff * falloff
      const i = (y * width + x) * 3
      out[i] = Math.max(0, Math.min(255, Math.round(out[i] * gain)))
      out[i + 1] = Math.max(0, Math.min(255, Math.round(out[i + 1] * gain)))
      out[i + 2] = Math.max(0, Math.min(255, Math.round(out[i + 2] * gain)))
    }
  }
  return out
}

async function render(sample, edits, width) {
  const { data, info } = await sharp(sample)
    .rotate()
    .resize(width, null, { withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let out = Buffer.alloc(data.length)
  for (let i = 0; i < data.length; i += 3) {
    const graded = gradeFilmPixel([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255], edits)
    out[i] = Math.round(graded[0] * 255)
    out[i + 1] = Math.round(graded[1] * 255)
    out[i + 2] = Math.round(graded[2] * 255)
  }
  out = applyClarity(out, info.width, info.height, edits.clarity)
  out = applyVignette(out, info.width, info.height, edits.vignette)
  out = applyGrain(out, info.width, info.height, edits.grain, edits.grainSize)
  return { out, info }
}

async function writeJpeg(buf, info, path, quality = 80) {
  await sharp(buf, { raw: { width: info.width, height: info.height, channels: 3 } })
    .jpeg({ quality, mozjpeg: true })
    .toFile(path)
}

const rendered = []
for (const preset of FILM_PACK_PRESETS) {
  const id = preset.id.slice('film:'.length)
  const sampleKey = LOOK_SAMPLE[id]
  const sample = SAMPLES[sampleKey]
  if (!sample) throw new Error(`No sample for ${id}`)
  const { out, info } = await render(sample, preset.edits, 960)
  const raw = { raw: { width: info.width, height: info.height, channels: 3 } }
  await writeJpeg(out, info, join(THUMBS, `${id}.jpg`))
  await sharp(out, raw)
    .resize(280, 350, { fit: 'cover', position: sampleKey === 'portrait' ? 'attention' : 'centre' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile(join(THUMBS, `${id}-thumb.jpg`))
  rendered.push({ id, name: preset.name, sample, sampleKey, out, info })
}

const cellW = 220
const cellH = 280
const labelH = 28
const cols = 6
const rows = 4
const pad = 16
const titleH = 40
const gridW = pad * 2 + cols * cellW
const gridH = titleH + pad + rows * (cellH + labelH) + pad
const composites = []

const title = Buffer.from(
  `<svg width="${gridW}" height="${titleH}"><rect width="100%" height="100%" fill="#12140f"/><text x="${pad}" y="26" fill="#f3f0e6" font-size="18" font-family="sans-serif">Film Pack: before and after, 12 looks</text></svg>`,
)
composites.push({ input: title, left: 0, top: 0 })

for (let i = 0; i < rendered.length; i++) {
  const look = rendered[i]
  const row = Math.floor(i / 3)
  const pair = i % 3
  const beforeLeft = pad + pair * 2 * cellW
  const afterLeft = beforeLeft + cellW
  const top = titleH + pad + row * (cellH + labelH)
  const before = await sharp(look.sample)
    .rotate()
    .resize(cellW, cellH, { fit: 'cover', position: look.sampleKey === 'portrait' ? 'attention' : 'centre' })
    .jpeg()
    .toBuffer()
  const after = await sharp(look.out, { raw: { width: look.info.width, height: look.info.height, channels: 3 } })
    .resize(cellW, cellH, { fit: 'cover', position: look.sampleKey === 'portrait' ? 'attention' : 'centre' })
    .jpeg()
    .toBuffer()
  const beforeLabel = Buffer.from(
    `<svg width="${cellW}" height="${labelH}"><rect width="100%" height="100%" fill="#12140f"/><text x="8" y="19" fill="#c8c4b8" font-size="13" font-family="sans-serif">Before</text></svg>`,
  )
  const afterLabel = Buffer.from(
    `<svg width="${cellW}" height="${labelH}"><rect width="100%" height="100%" fill="#12140f"/><text x="8" y="19" fill="#f3f0e6" font-size="13" font-family="sans-serif">${look.name}</text></svg>`,
  )
  composites.push(
    { input: before, left: beforeLeft, top },
    { input: after, left: afterLeft, top },
    { input: beforeLabel, left: beforeLeft, top: top + cellH },
    { input: afterLabel, left: afterLeft, top: top + cellH },
  )
}

const gridPath = process.env.FILM_PACK_GRID || '/tmp/film-pack-before-after-grid.jpg'
await sharp({
  create: { width: gridW, height: gridH, channels: 3, background: '#12140f' },
})
  .composite(composites)
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(gridPath)

console.log(`Wrote ${FILM_PACK_PRESETS.length} Film Pack previews and ${gridPath}`)
