import test from 'node:test'
import assert from 'node:assert/strict'
import { coarsePhotoLoadReason, setAnalyticsTransportForTests } from '../src/lib/analytics.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { classifyImageDrop, isCubeLutFile, isXmpPresetFile, readDirectoryEntries, splitImageSelection } from '../src/lib/files.ts'
import {
  DECODED_OBJECT_URL_CAP,
  allowAnotherPhotoLoadAttempt,
  coalescePhotoLoadFailures,
  decodedObjectUrlCount,
  loadPhotoOnce,
  releaseDecodedObjectUrl,
  rememberDecodedObjectUrl,
  resetPhotoLoadForTests,
  uniquePhotos,
} from '../src/lib/photoLoad.ts'
import { loadPreviewOnce, resetPreviewCacheForTests } from '../src/lib/rawPreviewCache.ts'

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
    ['too_large'],
  )
})

test('clearing the retry cache cannot emit the same failure again', async () => {
  resetPhotoLoadForTests()
  const events = capture()
  const file = photo('loop.jpg')
  let decodes = 0
  const decode = async () => {
    decodes += 1
    throw new Error('Could not decode image')
  }
  for (let i = 0; i < 20; i++) {
    allowAnotherPhotoLoadAttempt()
    await loadPhotoOnce(file, decode).catch(() => {})
  }
  assert.equal(decodes, 20)
  assert.equal(events.length, 1)
  assert.equal(events[0].props.reason, 'decode_error')
})

test('a rejected decode with an undefined reason is still remembered', async () => {
  resetPhotoLoadForTests()
  const events = capture()
  const file = photo('empty.webp')
  let decodes = 0
  await loadPhotoOnce(file, async () => {
    decodes += 1
    throw undefined
  }).catch(() => {})
  await loadPhotoOnce(file, async () => {
    decodes += 1
    throw undefined
  }).catch(() => {})
  assert.equal(decodes, 1)
  assert.equal(events.length, 1)
})

test('fulfilled object URLs are capped and a failed URL is not decoded again', async () => {
  resetPhotoLoadForTests()
  const image = /** @type {HTMLImageElement} */ ({})
  const urls = []
  for (let i = 0; i < DECODED_OBJECT_URL_CAP + 8; i++) {
    urls.push(rememberDecodedObjectUrl(`blob:ok-${i}`, Promise.resolve(image)))
  }
  await Promise.all(urls)
  assert.equal(decodedObjectUrlCount(), DECODED_OBJECT_URL_CAP)

  const failure = Promise.reject(new Error('Could not decode image'))
  failure.catch(() => {})
  const stored = rememberDecodedObjectUrl('blob:bad', failure)
  await failure.catch(() => {})
  const again = rememberDecodedObjectUrl('blob:bad', Promise.resolve(image))
  assert.equal(again, stored)

  releaseDecodedObjectUrl('blob:bad')
  rememberDecodedObjectUrl('blob:bad', Promise.resolve(image))
  assert.ok(decodedObjectUrlCount() <= DECODED_OBJECT_URL_CAP + 1)
})

test('a failed RAW preview is not decoded again for another File with the same name and size', async () => {
  resetPreviewCacheForTests()
  let decodes = 0
  const decode = async () => {
    decodes += 1
    throw new Error('LibRaw returned no RGB image')
  }
  const first = new File([Uint8Array.of(1, 2, 3)], 'IMG.CR2')
  const copy = new File([Uint8Array.of(1, 2, 3)], 'IMG.CR2')
  await loadPreviewOnce(first, decode).catch(() => {})
  await loadPreviewOnce(copy, decode).catch(() => {})
  for (let i = 0; i < 6; i++) {
    const ok = new File([Uint8Array.of(i)], `ok-${i}.jpg`)
    await loadPreviewOnce(ok, async () => ({ ok: true }))
  }
  await loadPreviewOnce(new File([Uint8Array.of(9, 9, 9)], 'IMG.CR2'), decode).catch(() => {})
  assert.equal(decodes, 1)
})

test('a dropped .xmp or .cube is a look, not an unsupported photo', () => {
  const xmp = new File(['<x:xmpmeta/>'], 'look.xmp', { type: 'application/octet-stream' })
  const cube = new File(['LUT_3D_SIZE 2'], 'film.CUBE', { type: 'application/octet-stream' })
  const jpeg = new File([Uint8Array.of(1)], 'shot.jpg', { type: 'image/jpeg' })
  const text = new File(['hello'], 'notes.txt', { type: 'text/plain' })
  assert.equal(isXmpPresetFile(xmp), true)
  assert.equal(isXmpPresetFile(jpeg), false)
  assert.equal(isCubeLutFile(cube), true)
  assert.equal(isCubeLutFile(xmp), false)
  const onlyPreset = splitImageSelection([xmp, cube])
  assert.equal(onlyPreset.files.length, 0)
  assert.deepEqual(onlyPreset.presetFiles.map((file) => file.name), ['look.xmp', 'film.CUBE'])
  assert.equal(onlyPreset.rejected.length, 0)
  const mixed = splitImageSelection([jpeg, xmp, cube, text])
  assert.deepEqual(mixed.files.map((file) => file.name), ['shot.jpg'])
  assert.deepEqual(mixed.presetFiles.map((file) => file.name), ['look.xmp', 'film.CUBE'])
  assert.deepEqual(mixed.rejected, ['notes.txt'])
})

test('routed .xmp and .cube files do not emit photo_load_failed', () => {
  const events = capture()
  const xmp = new File(['<x:xmpmeta/>'], 'Look.XMP')
  const cube = new File(['TITLE "Film"'], 'film.cube')
  const jpeg = new File([Uint8Array.of(1)], 'shot.jpg', { type: 'image/jpeg' })
  const onlyLooks = classifyImageDrop([xmp, cube])
  assert.equal(onlyLooks.unsupportedOnly, false)
  assert.equal(onlyLooks.files.length, 0)
  assert.equal(onlyLooks.presetFiles.length, 2)
  const mixed = classifyImageDrop([jpeg, xmp, new File(['nope'], 'notes.txt')])
  assert.equal(mixed.unsupportedOnly, false)
  assert.deepEqual(mixed.files.map((file) => file.name), ['shot.jpg'])
  assert.equal(events.length, 0)

  const rejected = classifyImageDrop([new File(['nope'], 'notes.txt'), new File(['nope'], 'other.TXT')])
  assert.equal(rejected.unsupportedOnly, true)
  assert.deepEqual(
    events.map((event) => event.props),
    [{ file_type: 'txt', reason: 'unsupported' }],
  )
})

test('a batch reports each extension and reason once, and a repeat does not flood', async () => {
  resetPhotoLoadForTests()
  const events = capture()
  const jpgs = Array.from({ length: 12 }, (_, index) => photo(`frame-${index}.jpg`, [index + 1]))
  const raws = Array.from({ length: 8 }, (_, index) => photo(`frame-${index}.CR2`, [200 + index]))
  const decode = async (file) => {
    throw new Error(file.name.toLowerCase().endsWith('.cr2') ? 'mystery failure' : 'Could not decode image')
  }

  await coalescePhotoLoadFailures(async () => {
    for (const file of [...jpgs, ...raws]) {
      await loadPhotoOnce(file, () => decode(file)).catch(() => {})
    }
  })
  assert.equal(events.length, 2)
  assert.deepEqual(events[0], {
    name: 'photo_load_failed',
    props: { file_type: 'jpg', reason: 'decode_error', count: '12' },
  })
  assert.deepEqual(events[1], {
    name: 'photo_load_failed',
    props: { file_type: 'cr2', reason: 'unknown', count: '8' },
  })

  await coalescePhotoLoadFailures(async () => {
    for (const file of [...jpgs, ...raws]) {
      await loadPhotoOnce(file, () => decode(file)).catch(() => {})
    }
  })
  assert.equal(events.length, 2)
})

test('open-failure copy tells the person to try another file, in English and Spanish', () => {
  const en = editorCopy('en').status
  const es = editorCopy('es').status
  assert.match(en.openFailedDecode('frame.webp'), /frame\.webp/)
  assert.match(en.openFailedDecode('frame.webp'), /Try another photo/)
  assert.match(en.openFailedLarge('frame.dng'), /too large/)
  assert.match(en.openFailedGeneric('frame.jpg'), /Try another photo/)
  assert.equal(en.batchSkipped(2, 1, false), "Loaded 2 photos. 1 file couldn't be read and was skipped.")
  assert.equal(en.batchSkipped(0, 3, false), "3 files couldn't be read and were skipped.")
  assert.equal(en.importedDrop(1, 1, null, 0), 'Imported 1 preset and 1 LUT.')
  assert.equal(en.importedDrop(1, 0, 'Warm', 0), 'Imported preset “Warm”.')
  assert.match(es.batchSkipped(2, 1, false), /2 fotos cargadas/)
  assert.match(es.batchSkipped(2, 1, false), /se ha omitido/)
  assert.match(es.importedDrop(0, 1, 'Film', 0), /LUT/)
  assert.match(en.openFailedMany(3), /Try another file/)
  assert.match(es.openFailedDecode('frame.heic'), /frame\.heic/)
  assert.match(es.openFailedDecode('frame.heic'), /otra foto/)
  assert.match(es.openFailedLarge('frame.dng'), /demasiado grande/)
  assert.match(es.openFailedMany(2), /otro archivo/)
  assert.match(editorCopy('en').preview.couldNotShow, /Open another file/)
  assert.match(editorCopy('es').preview.couldNotShow, /Abre otro archivo/)
  assert.equal(en.heicCorrupt('broken.heic'), 'Could not decode broken.heic. The HEIC file may be corrupted.')
})
