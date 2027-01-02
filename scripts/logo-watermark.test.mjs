import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_LOGO_WATERMARK, logoPlacement } from '../src/lib/logoWatermark.ts'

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
