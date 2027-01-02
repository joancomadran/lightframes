import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { DEFAULT_LOGO_WATERMARK, drawLogoWatermark, logoPlacement } from '../src/lib/logoWatermark.ts'

const area = { x: 10, y: 20, w: 200, h: 100 }
const logo = { width: 80, height: 40 }

test('logo placement honours the 9-grid, size and margin', () => {
  const mark = { ...DEFAULT_LOGO_WATERMARK, enabled: true, size: 0.2, margin: 0.1, opacity: 1 }
  const short = 100
  const w = 0.2 * short
  const h = w * (40 / 80)
  const pad = 0.1 * short

  const br = logoPlacement(area, logo, { ...mark, position: 'bottom-right' })
  assert.equal(br.w, w)
  assert.equal(br.h, h)
  assert.equal(br.x, area.x + area.w - pad - w)
  assert.equal(br.y, area.y + area.h - pad - h)

  const tl = logoPlacement(area, logo, { ...mark, position: 'top-left' })
  assert.equal(tl.x, area.x + pad)
  assert.equal(tl.y, area.y + pad)

  const c = logoPlacement(area, logo, { ...mark, position: 'center' })
  assert.equal(c.x, area.x + (area.w - w) / 2)
  assert.equal(c.y, area.y + (area.h - h) / 2)

  const tc = logoPlacement(area, logo, { ...mark, position: 'top-center' })
  assert.equal(tc.x, area.x + (area.w - w) / 2)
  assert.equal(tc.y, area.y + pad)

  const mr = logoPlacement(area, logo, { ...mark, position: 'middle-right' })
  assert.equal(mr.x, area.x + area.w - pad - w)
  assert.equal(mr.y, area.y + (area.h - h) / 2)
})

test('the same logo is stamped on every photo in a batch, including different sizes', async () => {
  const mark = { ...DEFAULT_LOGO_WATERMARK, enabled: true, size: 0.22, margin: 0.04, opacity: 1 }
  const stamp = createCanvas(80, 40)
  const stampCtx = stamp.getContext('2d')
  stampCtx.fillStyle = '#c8f560'
  stampCtx.fillRect(0, 0, 80, 40)
  const logo = await loadImage(stamp.toBuffer('image/png'))

  const photos = [
    { w: 240, h: 320 },
    { w: 360, h: 240 },
  ]
  for (const photo of photos) {
    const canvas = createCanvas(photo.w, photo.h)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#203040'
    ctx.fillRect(0, 0, photo.w, photo.h)
    drawLogoWatermark(ctx, logo, { width: 80, height: 40 }, mark, { x: 0, y: 0, w: photo.w, h: photo.h })
    const box = logoPlacement({ x: 0, y: 0, w: photo.w, h: photo.h }, { width: 80, height: 40 }, mark)
    const pixel = ctx.getImageData(Math.round(box.x + box.w / 2), Math.round(box.y + box.h / 2), 1, 1).data
    assert.ok(pixel[1] > 180, `logo missing on ${photo.w}x${photo.h}`)
    assert.ok(pixel[0] > 140, `logo colour missing on ${photo.w}x${photo.h}`)
  }
})
