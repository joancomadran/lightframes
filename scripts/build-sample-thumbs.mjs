/**
 * Writes public/samples/thumbs/*.webp: the thumbnails the editor's empty state shows.
 * Uncropped, at least 240×360, so `object-fit: cover` frames them as it framed the full JPEG
 * on tiles up to ~120×180 CSS px at 2×. Run after adding or changing a photo in public/samples.
 */
import { readdir, mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const dir = new URL('../public/samples/', import.meta.url)
const out = new URL('thumbs/', dir)
await mkdir(out, { recursive: true })

for (const file of (await readdir(dir)).filter((f) => f.endsWith('.jpg'))) {
  const dest = new URL(file.replace(/\.jpg$/, '.webp'), out)
  const info = await sharp(new URL(file, dir).pathname).rotate().resize(240, 360, { fit: 'outside' }).webp({ quality: 72 }).toFile(dest.pathname)
  console.log(`${file} → thumbs/${file.replace(/\.jpg$/, '.webp')} (${Math.round(info.size / 1024)} KB)`)
}
