#!/usr/bin/env node
/**
 * Renders Film Pack stills for the free-presets page and a before/after grid
 * for review. Uses the same grade as the downloadable .cube files.
 */
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILM_PACK_PRESETS } from '../src/lib/filmPackPresets.ts'
import { gradeFilmPixel } from '../src/lib/filmPackExport.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const THUMBS = join(root, 'public/site/looks/film-pack')
const sharp = (await import('sharp')).default

mkdirSync(THUMBS, { recursive: true })

async function render(sample, edits, width) {
  const { data, info } = await sharp(sample)
    .resize(width, null, { withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(data.length)
  for (let i = 0; i < data.length; i += 3) {
    const graded = gradeFilmPixel([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255], edits)
    out[i] = Math.round(graded[0] * 255)
    out[i + 1] = Math.round(graded[1] * 255)
    out[i + 2] = Math.round(graded[2] * 255)
  }
  return { out, info }
}

const sample = join(root, 'public/samples/pagoda.jpg')
for (const preset of FILM_PACK_PRESETS) {
  const id = preset.id.slice('film:'.length)
  const { out, info } = await render(sample, preset.edits, 960)
  const raw = { raw: { width: info.width, height: info.height, channels: 3 } }
  await sharp(out, raw).jpeg({ quality: 80, mozjpeg: true }).toFile(join(THUMBS, `${id}.jpg`))
  await sharp(out, raw)
    .resize(280, 350, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile(join(THUMBS, `${id}-thumb.jpg`))
}

console.log(`Wrote ${FILM_PACK_PRESETS.length} Film Pack previews`)
