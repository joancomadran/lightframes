import test from 'node:test'
import assert from 'node:assert/strict'
import { coarsePhotoLoadReason, setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { readDirectoryEntries } from '../src/lib/files.ts'
import {
  allowAnotherPhotoLoadAttempt,
  loadPhotoOnce,
  resetPhotoLoadForTests,
  uniquePhotos,
} from '../src/lib/photoLoad.ts'

function capture() {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props: props ? { ...props } : undefined })
  })
  return events
}

function photo(name, bytes = [1, 2, 3]) {
  return new File([Uint8Array.from(bytes)], name, { type: 'image/jpeg' })
}

test('a failed photo is decoded and reported once when the load is repeated', async () => {
  resetPhotoLoadForTests()
  const events = capture()
  const file = photo('shot.jpg')
  let decodes = 0
  const decode = async () => {
    decodes += 1
    throw new DOMException("The HTMLImageElement is in the 'broken' state.", 'InvalidStateError')
  }

  for (let i = 0; i < 25; i++) {
    await loadPhotoOnce(file, decode).catch(() => {})
  }
  await Promise.all(Array.from({ length: 10 }, () => loadPhotoOnce(photo('shot.jpg'), decode).catch(() => {})))

  assert.equal(decodes, 1)
  assert.equal(events.length, 1)
  assert.deepEqual(events[0], {
    name: 'photo_load_failed',
    props: { file_type: 'jpg', reason: 'decode_error' },
  })
  assert.equal(coarsePhotoLoadReason(new DOMException('', 'EncodingError')), 'decode_error')
})

test('a directory reader that repeats the same entry does not keep loading it', async () => {
  const stuck = { fullPath: '/DCIM/IMG_0001.CR2', name: 'IMG_0001.CR2' }
  let reads = 0
  const entries = await readDirectoryEntries(async () => {
    reads += 1
    return [stuck]
  })
  assert.equal(entries.length, 1)
  assert.equal(reads, 2)

  resetPhotoLoadForTests()
  const events = capture()
  let decodes = 0
  const copies = Array.from({ length: 30 }, () => photo('IMG_0001.CR2', [9, 9, 9, 9]))
  assert.equal(uniquePhotos(copies).length, 1)
  for (const file of copies) {
    await loadPhotoOnce(file, async () => {
      decodes += 1
      throw new Error('memory access out of bounds')
    }).catch(() => {})
  }
  assert.equal(decodes, 1)
  assert.equal(events.length, 1)
  assert.equal(events[0].props.reason, 'decode_error')
  assert.equal(events[0].props.file_type, 'cr2')
})

test('an explicit retry can load the file again, still only once', async () => {
  resetPhotoLoadForTests()
  const events = capture()
  const file = photo('huge.dng', [4, 5])
  let decodes = 0
  const decode = async () => {
    decodes += 1
    throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
  }
  await loadPhotoOnce(file, decode).catch(() => {})
  await loadPhotoOnce(file, decode).catch(() => {})
  allowAnotherPhotoLoadAttempt()
  await loadPhotoOnce(file, decode).catch(() => {})
  await loadPhotoOnce(file, decode).catch(() => {})
  assert.equal(decodes, 2)
  assert.deepEqual(
    events.map((event) => event.props.reason),
    ['too_large', 'too_large'],
  )
})

test('open-failure copy tells the person to try another file, in English and Spanish', () => {
  const en = editorCopy('en').status
  const es = editorCopy('es').status
  assert.match(en.openFailedDecode('frame.webp'), /frame\.webp/)
  assert.match(en.openFailedDecode('frame.webp'), /Try another photo/)
  assert.match(en.openFailedLarge('frame.dng'), /too large/)
  assert.match(en.openFailedGeneric('frame.jpg'), /Try another photo/)
  assert.match(en.openFailedMany(3), /Try another file/)
  assert.match(es.openFailedDecode('frame.heic'), /frame\.heic/)
  assert.match(es.openFailedDecode('frame.heic'), /otra foto/)
  assert.match(es.openFailedLarge('frame.dng'), /demasiado grande/)
  assert.match(es.openFailedMany(2), /otro archivo/)
  assert.match(editorCopy('en').preview.couldNotShow, /Open another file/)
  assert.match(editorCopy('es').preview.couldNotShow, /Abre otro archivo/)
  assert.equal(en.heicCorrupt('broken.heic'), 'Could not decode broken.heic. The HEIC file may be corrupted.')
})
