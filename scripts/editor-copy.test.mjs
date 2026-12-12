import test from 'node:test'
import assert from 'node:assert/strict'
import { editorCopy, editorLangFromLocation } from '../src/lib/editorCopy.ts'
import pack from '../src/data/free-pack-looks.json' with { type: 'json' }
import { trackFreePackDownload, setAnalyticsTransportForTests } from '../src/lib/analytics.ts'

test('editor language follows the route when html lang is missing', () => {
  assert.equal(editorLangFromLocation('/editor', ''), 'en')
  assert.equal(editorLangFromLocation('/es/editor', ''), 'es')
  assert.equal(editorLangFromLocation('/es/editor', 'en'), 'en')
  assert.equal(editorLangFromLocation('/editor', 'es'), 'es')
})

test('empty-state copy keeps the tagline and never says 100% private', () => {
  const en = editorCopy('en')
  const es = editorCopy('es')
  assert.equal(en.empty.title, 'The open-source photo editor that stays on your device')
  assert.equal(es.empty.title, 'El editor de fotos open source que se queda en tu dispositivo')
  assert.equal(en.empty.nothingUploaded, 'Nothing uploaded')
  assert.equal(es.empty.nothingUploaded, 'Sin subir archivos')
  assert.deepEqual(
    en.empty.samples.map((sample) => sample.file),
    ['pagoda.jpg', 'twelve-apostles.jpg', 'opera-night.jpg'],
  )
  assert.deepEqual(
    es.empty.samples.map((sample) => sample.file),
    en.empty.samples.map((sample) => sample.file),
  )
  const blob = JSON.stringify({ en, es })
  assert.equal(blob.toLowerCase().includes('100% private'), false)
  assert.equal(blob.toLowerCase().includes('100 % privado'), false)
})

test('new editor strings exist in English and Spanish without an em dash', () => {
  for (const lang of ['en', 'es']) {
    const copy = editorCopy(lang)
    const blob = JSON.stringify({
      update: copy.update,
      model: copy.model,
      saved: copy.saved,
      presetBackup: { import: copy.presets.import, backup: copy.presets.backup },
      xmpDrop: {
        title: copy.xmpDrop.title,
        one: copy.xmpDrop.body(1),
        many: copy.xmpDrop.body(2),
        confirm: copy.xmpDrop.confirm,
        confirmMany: copy.xmpDrop.confirmMany,
        cancel: copy.xmpDrop.cancel,
      },
      batch: copy.status.batchSkipped(3, 2, false),
      imported: copy.status.importedDrop(1, 1, 'Look', 0),
      handoff: [copy.export.readyOne, copy.export.readyMany(2), copy.export.share, copy.export.save, copy.export.shareFailed],
    })
    assert.equal(blob.includes('\u2014'), false)
    assert.equal(blob.includes('\u2013'), false)
  }
  assert.equal(editorCopy('en').update.message, 'New version available')
  assert.equal(editorCopy('en').update.reload, 'Reload')
  assert.equal(editorCopy('en').update.current('2026.12.12 · 3d0165a'), 'Version 2026.12.12 · 3d0165a')
  assert.match(editorCopy('es').update.versions('a', 'b'), /^De la versión a a la b$/)
  assert.equal(editorCopy('en').model.retry, 'Retry')
  assert.match(editorCopy('es').update.message, /versión/)
  assert.equal(editorCopy('es').model.retry, 'Reintentar')
  assert.match(editorCopy('es').xmpDrop.body(1), /\.xmp/)
  assert.equal(
    editorCopy('en').saved.notice,
    'Your edits and presets are saved in this browser, nothing is uploaded.',
  )
  assert.equal(
    editorCopy('en').saved.noticePhotos,
    'Your photos, edits and presets are saved in this browser. Nothing is uploaded.',
  )
  assert.equal(
    editorCopy('es').saved.noticePhotos,
    'Tus fotos, ediciones y presets se guardan en este navegador. No se sube nada.',
  )
  assert.match(editorCopy('es').saved.notice, /navegador/)
  assert.equal(editorCopy('en').presets.backup, 'Export my presets')
  assert.equal(editorCopy('es').presets.import, 'Importar presets')
})

test('english status lines used by the editor stay exact', () => {
  const status = editorCopy('en').status
  assert.equal(status.loaded(1, 1, false), 'Loaded 1 image; 1 failed')
  assert.equal(status.loaded(2, 0, false), 'Loaded 2 images')
  assert.equal(status.loaded(1, 0, true), 'Added 1 image')
  assert.equal(status.couldNotOpen(1), 'Could not open 1 image')
  assert.equal(status.couldNotOpen(2), 'Could not open 2 images')
  assert.equal(status.openToBegin, 'Open images to begin')
  assert.equal(status.exportFailed, 'Export failed')
  assert.equal(editorCopy('es').status.loaded(1, 0, false), '1 imagen cargada')
  assert.equal(editorCopy('es').status.couldNotOpen(1), 'No se ha podido abrir 1 imagen')
})

test('the free pack is eight looks with Spanish names', () => {
  assert.equal(pack.looks.length, 8)
  assert.equal(pack.looks[0].name, 'Coastal Mist')
  assert.equal(pack.looks[0].nameEs, 'Bruma costera')
  assert.equal(editorCopy('es').presets.freePack, 'Pack Lightframes')
  assert.equal(editorCopy('en').presets.freePack, 'Lightframes Pack')
  assert.match(editorCopy('en').presets.packText, /\.xmp.*\.cube/)
  assert.match(editorCopy('es').presets.packText, /\.xmp.*\.cube/)
})

test('the pack zip download event stays free_pack_download', () => {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props })
  })
  trackFreePackDownload('full-pack')
  assert.deepEqual(events, [{ name: 'free_pack_download', props: { look: 'full-pack' } }])
  setAnalyticsTransportForTests(null)
})
