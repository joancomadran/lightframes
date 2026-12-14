import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSidecar, parseSidecar, serializeSidecar, uniqueName } from '../src/lib/workFolder.ts'
import { buildExportFilename } from '../src/lib/imageProcessing.ts'
import { cloneEdits, DEFAULT_EDITS, DEFAULT_EXPORT_OPTIONS } from '../src/types/edits.ts'

const edited = () => {
  const edits = cloneEdits(DEFAULT_EDITS)
  edits.exposure = 0.7
  edits.lensBlur = { amount: 30, range: 10, focus: { x: 0.2, y: 0.4 } }
  return edits
}

test('the sidecar round-trips edits, stars and flags by file name', () => {
  const sidecar = buildSidecar(
    [
      { name: 'a.jpg', edits: edited(), rating: 4, flag: 'pick' },
      { name: 'b.CR3', edits: cloneEdits(DEFAULT_EDITS), rating: 0, flag: 'reject' },
    ],
    null,
    new Date('2026-12-15T10:00:00Z'),
  )
  const back = parseSidecar(serializeSidecar(sidecar))
  assert.equal(back.updatedAt, '2026-12-15T10:00:00.000Z')
  assert.equal(back.photos['a.jpg'].rating, 4)
  assert.equal(back.photos['a.jpg'].flag, 'pick')
  assert.equal(back.photos['a.jpg'].edits.exposure, 0.7)
  assert.deepEqual(back.photos['a.jpg'].edits.lensBlur, { amount: 30, range: 10, focus: { x: 0.2, y: 0.4 } })
  assert.equal(back.photos['b.CR3'].flag, 'reject')
})

test('photos not open now keep their entry', () => {
  const first = buildSidecar([{ name: 'gone.jpg', edits: edited(), rating: 2, flag: null }], null)
  const next = buildSidecar([{ name: 'other.jpg', edits: cloneEdits(DEFAULT_EDITS), rating: 1, flag: null }], first)
  assert.deepEqual(Object.keys(next.photos).sort(), ['gone.jpg', 'other.jpg'])
  assert.equal(next.photos['gone.jpg'].rating, 2)
})

test('a broken or foreign sidecar is ignored, bad values are clamped', () => {
  assert.equal(parseSidecar('not json'), null)
  assert.equal(parseSidecar('{"photos":{}}'), null)
  const parsed = parseSidecar(
    JSON.stringify({ app: 'lightframes', version: 1, photos: { 'x.jpg': { edits: { exposure: 1 }, rating: 9, flag: 'maybe' }, 'y.jpg': 3 } }),
  )
  assert.deepEqual(Object.keys(parsed.photos), ['x.jpg'])
  assert.equal(parsed.photos['x.jpg'].rating, 5)
  assert.equal(parsed.photos['x.jpg'].flag, null)
  assert.equal(parsed.photos['x.jpg'].edits.exposure, 1)
})

test('exports never take an existing name', () => {
  const taken = new Set(['a.jpg', 'a (2).jpg'])
  assert.equal(uniqueName('b.jpg', (n) => taken.has(n)), 'b.jpg')
  assert.equal(uniqueName('a.jpg', (n) => taken.has(n)), 'a (3).jpg')
  assert.equal(uniqueName('noext', (n) => n === 'noext'), 'noext (2)')
})

test('filename tokens fill in number, date, folder and stars', () => {
  const options = { ...DEFAULT_EXPORT_OPTIONS, filenamePattern: '{folder}_{date}_{n}_{stars}-{name}' }
  const name = buildExportFilename('IMG_0042.CR3', options, {
    index: 6,
    total: 40,
    folder: 'Boda: Ana/Luis',
    rating: 4,
    date: new Date(2026, 11, 15),
  })
  assert.equal(name, 'Boda- Ana-Luis_2026-12-15_007_4-IMG_0042.jpg')
  assert.equal(buildExportFilename('a.png', { ...options, filenamePattern: '{n}' }, { index: 0, total: 1200 }), '0001.jpg')
  assert.equal(buildExportFilename('photo.jpg', DEFAULT_EXPORT_OPTIONS), 'photo-edited.jpg')
})
