import test from 'node:test'
import assert from 'node:assert/strict'
import { COLLAGE_LAYOUTS, layoutById } from '../src/lib/collage.ts'

const all = Object.entries(COLLAGE_LAYOUTS).flatMap(([count, layouts]) => layouts.map((l) => ({ count: Number(count), l })))

test('every layout holds as many cells as its photo count, inside the slide', () => {
  for (const { count, l } of all) {
    assert.equal(l.cells.length, count, l.id)
    for (const [x, y, w, h] of l.cells) {
      assert.ok(x >= -1e-9 && y >= -1e-9 && w > 0 && h > 0 && x + w <= 1 + 1e-9 && y + h <= 1 + 1e-9, `${l.id} cell out of the slide`)
    }
  }
})

test('layout ids are unique, and each id finds its layout', () => {
  const ids = all.map(({ l }) => l.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const { l } of all) assert.equal(layoutById(l.id), l)
})

test('Creator layouts come after the free ones, and every count from 2 keeps its free layouts first', () => {
  for (const [count, layouts] of Object.entries(COLLAGE_LAYOUTS)) {
    const firstCreator = layouts.findIndex((l) => l.creator)
    if (firstCreator < 0) continue
    assert.ok(firstCreator > 0, `count ${count} starts with a Creator layout`)
    assert.ok(layouts.slice(firstCreator).every((l) => l.creator), `count ${count} mixes free and Creator layouts`)
  }
  for (let count = 2; count <= 9; count++) {
    assert.ok(COLLAGE_LAYOUTS[count].some((l) => l.creator), `no Creator layout for ${count} photos`)
  }
})

test('Creator cells do not overlap', () => {
  for (const { l } of all.filter(({ l }) => l.creator)) {
    l.cells.forEach(([ax, ay, aw, ah], i) => {
      l.cells.slice(i + 1).forEach(([bx, by, bw, bh]) => {
        const overlapW = Math.min(ax + aw, bx + bw) - Math.max(ax, bx)
        const overlapH = Math.min(ay + ah, by + bh) - Math.max(ay, by)
        assert.ok(overlapW <= 1e-9 || overlapH <= 1e-9, `${l.id} has overlapping cells`)
      })
    })
  }
})
