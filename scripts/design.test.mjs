import test from 'node:test'
import assert from 'node:assert/strict'
import {
  alignOnPage,
  arrangeLayer,
  aspectSize,
  createDesignDoc,
  designPhotoIds,
  hitTest,
  linearGradientPoints,
  resizeDoc,
  sanitizeDesignDoc,
  shapeLayer,
  snapMove,
  wrapText,
} from '../src/lib/design.ts'
import { isOnDemandFont } from '../src/lib/precacheManifest.js'

/** Every character is 10 px wide. */
const measure = (s) => Array.from(s).length * 10

test('text wraps on words, keeps blank lines and breaks words longer than the box', () => {
  assert.deepEqual(
    wrapText('hello big world', 100, measure).map((l) => l.text),
    ['hello big', 'world'],
  )
  assert.deepEqual(
    wrapText('one\n\ntwo', 100, measure).map((l) => l.text),
    ['one', '', 'two'],
  )
  assert.deepEqual(
    wrapText('abcdefghijkl', 50, measure).map((l) => l.text),
    ['abcde', 'fghij', 'kl'],
  )
  // Letter spacing counts between letters, not after the last one.
  assert.equal(wrapText('abc', 1000, measure, 5)[0].width, 40)
  assert.deepEqual(
    wrapText('ab cd', 50, measure, 5).map((l) => l.text),
    ['ab', 'cd'],
  )
})

test('linear gradients follow CSS angles across the whole box', () => {
  const down = linearGradientPoints(100, 200, 180)
  assert.equal(Math.round(down.x0), 50)
  assert.equal(Math.round(down.y0) + 0, 0)
  assert.equal(Math.round(down.y1), 200)
  const right = linearGradientPoints(100, 200, 90)
  assert.equal(Math.round(right.x0) + 0, 0)
  assert.equal(Math.round(right.x1), 100)
  assert.equal(Math.round(right.y0), 100)
})

test('moving boxes snap to the page centre and edges', () => {
  const page = { width: 1000, height: 800 }
  const centred = snapMove({ x: 447, y: 10, w: 100, h: 50 }, page, 5)
  assert.equal(centred.x, 450)
  assert.deepEqual(
    centred.guides.map((g) => g.axis),
    ['x'],
  )
  const edge = snapMove({ x: 3, y: 747, w: 100, h: 50 }, page, 5)
  assert.equal(edge.x, 0)
  assert.equal(edge.y, 750)
  const free = snapMove({ x: 200, y: 200, w: 100, h: 50 }, page, 5)
  assert.deepEqual(free, { x: 200, y: 200, guides: [] })
})

test('formats have Instagram sizes and the photo format follows the photo', () => {
  assert.deepEqual(aspectSize('4:5'), { width: 1080, height: 1350 })
  assert.deepEqual(aspectSize('9:16'), { width: 1080, height: 1920 })
  assert.deepEqual(aspectSize('photo', 1.5), { width: 1920, height: 1280 })
  assert.deepEqual(aspectSize('photo', 0.5), { width: 960, height: 1920 })
  assert.equal(createDesignDoc('a').aspect, 'photo')
  assert.equal(createDesignDoc(null).aspect, '4:5')
})

test('resizing the page keeps layers in place relative to it', () => {
  const doc = createDesignDoc(null)
  const square = shapeLayer(doc, 'rect', { x: 440, y: 575, w: 200, h: 200 })
  const resized = resizeDoc({ ...doc, layers: [square] }, 1080, 1920, '9:16')
  const layer = resized.layers[0]
  assert.equal(resized.aspect, '9:16')
  // Centre stays at the page centre; width is unchanged as the page width is.
  assert.equal(Math.round(layer.x + layer.w / 2), 540)
  assert.equal(Math.round(layer.y + layer.h / 2), 960)
  assert.equal(Math.round(layer.w), 200)
})

test('hit testing respects rotation and order', () => {
  const doc = createDesignDoc(null)
  const bottom = shapeLayer(doc, 'rect', { x: 0, y: 0, w: 400, h: 400 })
  const thin = shapeLayer(doc, 'rect', { x: 100, y: 190, w: 200, h: 20, rotation: 90 })
  const withLayers = { ...doc, layers: [bottom, thin] }
  // (200, 120) is inside the bar once it stands upright.
  assert.equal(hitTest(withLayers, 200, 120)?.id, thin.id)
  // (120, 200) was on the unrotated bar, now it is only the square below.
  assert.equal(hitTest(withLayers, 120, 200)?.id, bottom.id)
  assert.equal(hitTest(withLayers, 900, 900), null)
  assert.equal(hitTest({ ...withLayers, layers: [{ ...bottom, hidden: true }] }, 10, 10), null)
})

test('arranging and aligning layers', () => {
  const doc = createDesignDoc(null)
  const a = shapeLayer(doc, 'rect', { x: 10, y: 10, w: 100, h: 100 })
  const b = shapeLayer(doc, 'ellipse')
  const c = shapeLayer(doc, 'star')
  const withLayers = { ...doc, layers: [a, b, c] }
  assert.deepEqual(
    arrangeLayer(withLayers, a.id, 'front').layers.map((l) => l.id),
    [b.id, c.id, a.id],
  )
  assert.deepEqual(
    arrangeLayer(withLayers, c.id, 'backward').layers.map((l) => l.id),
    [a.id, c.id, b.id],
  )
  const right = alignOnPage(withLayers, a.id, 'right').layers[0]
  assert.equal(right.x, doc.width - 100)
  const middle = alignOnPage(withLayers, a.id, 'middle').layers[0]
  assert.equal(middle.y, (doc.height - 100) / 2)
})

test('a stored design is checked field by field', () => {
  assert.equal(sanitizeDesignDoc(null), null)
  assert.equal(sanitizeDesignDoc({ version: 2 }), null)
  const doc = sanitizeDesignDoc({
    version: 1,
    aspect: 'nope',
    width: 'x',
    background: { photoId: 'p1', fit: 'contain', fill: { kind: 'linear', stops: [{ color: '#fff' }], angle: 45 } },
    layers: [
      { type: 'text', id: 't', text: 'Hi', weight: 99999, align: 'sideways', fill: null, stroke: { color: 'red' } },
      { type: 'shape', id: 's', shape: 'blob', fill: { kind: 'solid', color: '#123456' } },
      { type: 'image', id: 'i', photoId: 'p2' },
      { type: 'video' },
      'junk',
    ],
  })
  assert.equal(doc.aspect, '4:5')
  assert.equal(doc.width, 1080)
  assert.equal(doc.background.fit, 'contain')
  assert.equal(doc.background.fill.kind, 'linear')
  assert.equal(doc.background.fill.stops[1].color, '#000000')
  assert.equal(doc.layers.length, 3)
  const [text, shape] = doc.layers
  assert.equal(text.weight, 950)
  assert.equal(text.align, 'center')
  assert.equal(text.fill, null)
  assert.equal(text.stroke.color, '#000000')
  assert.equal(shape.shape, 'rect')
  assert.deepEqual(designPhotoIds(doc), ['p1', 'p2'])
})

test('only the interface fonts are precached; Text studio fonts load on demand', () => {
  assert.equal(isOnDemandFont('_astro/figtree-latin-wght-normal.D_ZTVpCC.woff2'), false)
  assert.equal(isOnDemandFont('_astro/bricolage-grotesque-latin-wght-normal.Ab12Cd34.woff2'), false)
  assert.equal(isOnDemandFont('_astro/playfair-display-latin-wght-normal.Ab12Cd34.woff2'), true)
  assert.equal(isOnDemandFont('_astro/EditorRoot.CDCFUTxp.js'), false)
})
