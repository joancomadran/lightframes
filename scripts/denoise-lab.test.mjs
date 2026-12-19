import test from 'node:test'
import assert from 'node:assert/strict'
import { LAB_MODELS, LAB_PAD, LAB_TILE, LAB_TILE_SMALL, labTileStarts } from '../src/lib/denoiseLab.ts'
import { includeInSitemap } from '../src/site/sitemapFilter.mjs'

/** The pixels a row of tiles writes back, as the worker keeps them. */
function kept(length, tile = LAB_TILE) {
  const covered = new Array(length).fill(0)
  for (const start of labTileStarts(length, tile)) {
    const from = start === 0 ? 0 : start + LAB_PAD
    const to = start + tile >= length ? length : start + tile - LAB_PAD
    for (let x = from; x < to; x++) covered[x] += 1
  }
  return covered
}

test('tiles cover every pixel and stay inside the image', () => {
  for (const length of [1, 100, 256, 257, 480, 512, 1601, 2400, 6000]) {
    const starts = labTileStarts(length)
    assert.ok(starts.every((s) => s >= 0 && (length <= LAB_TILE ? s === 0 : s + LAB_TILE <= length)), `length ${length}`)
    assert.ok(kept(length).every((n) => n >= 1), `gap at length ${length}`)
  }
})

test('small tiles for phones cover every pixel too', () => {
  assert.equal(LAB_TILE_SMALL % 8, 0, 'SCUNet needs sides divisible by 8')
  for (const length of [1, 100, 128, 129, 384, 1601, 2048, 2400]) {
    const starts = labTileStarts(length, LAB_TILE_SMALL)
    assert.ok(starts.every((s) => s >= 0 && (length <= LAB_TILE_SMALL ? s === 0 : s + LAB_TILE_SMALL <= length)), `length ${length}`)
    assert.ok(kept(length, LAB_TILE_SMALL).every((n) => n >= 1), `gap at length ${length}`)
  }
})

test('models are pinned to a revision and a SHA-256', () => {
  for (const spec of Object.values(LAB_MODELS)) {
    for (const file of [spec.model, spec.data].filter(Boolean)) {
      assert.match(file.url, /^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/[0-9a-f]{40}\//)
      assert.match(file.sha256, /^[0-9a-f]{64}$/)
    }
  }
})

test('the lab stays out of the sitemap', () => {
  assert.equal(includeInSitemap('https://www.lightframes.si/lab/denoise'), false)
})
