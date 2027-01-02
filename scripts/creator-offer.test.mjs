import test from 'node:test'
import assert from 'node:assert/strict'
import { editorCopy } from '../src/lib/editorCopy.ts'
import { offerFreePath, offerKind, offerVisual } from '../src/lib/creatorOffer.ts'
import { denoiseForExport, upscaleForExport, FREE_UPSCALE } from '../src/lib/pro.ts'
import { setAnalyticsTransportForTests, trackCreatorCtaClick, trackProUnlockClicked } from '../src/lib/analytics.ts'

test('each locked source maps to a specific offer and a free path that still works', () => {
  assert.equal(offerKind('denoiseExport'), 'denoise')
  assert.equal(offerKind('upscale4'), 'upscale4')
  assert.equal(offerKind('upscaleBatch'), 'batch')
  assert.equal(offerKind('collageLayout'), 'collage')
  assert.equal(offerKind('panel'), 'general')
  assert.equal(offerKind('export_lut'), 'exportLut')
  assert.equal(offerKind('logo_watermark'), 'logoWatermark')
  assert.equal(offerVisual('denoiseExport'), 'denoise')
  assert.equal(offerVisual('upscale4'), 'upscale')
  assert.equal(offerVisual('export_lut'), 'look')
  assert.equal(offerFreePath('denoiseExport'), 'denoise')
  assert.equal(offerFreePath('upscale4'), 'upscale2')
  assert.equal(offerFreePath('export_lut'), 'exportLut')
  assert.equal(FREE_UPSCALE, 2)
  assert.deepEqual(upscaleForExport(2, false, 1), { upscale: 2, limited: [] })
  assert.deepEqual(upscaleForExport(4, false, 1), { upscale: 2, limited: ['upscale4'] })
  assert.deepEqual(upscaleForExport(2, false, 3), { upscale: 1, limited: ['upscaleBatch'] })
  assert.deepEqual(denoiseForExport({ denoise: 0.8, maxEdge: 2048 }, false).limited, ['creator'])
  assert.equal(denoiseForExport({ denoise: 0, maxEdge: 2048 }, false).denoise, 0)
})

test('offer copy exists in English and Spanish without an em dash or 100% private', () => {
  for (const lang of ['en', 'es']) {
    const copy = editorCopy(lang)
    const blob = JSON.stringify({ offer: copy.pro.offer, coffeeTip: copy.coffeeTip })
    assert.equal(blob.includes('\u2014'), false)
    assert.equal(blob.includes('\u2013'), false)
    assert.equal(blob.toLowerCase().includes('100% private'), false)
    assert.equal(blob.toLowerCase().includes('100 % privado'), false)
    assert.match(copy.pro.offer.price, /29 €/)
    assert.equal(copy.pro.offer.price.includes('EUR'), false)
    assert.equal(copy.pro.offer.term.toLowerCase().includes('one payment'), false)
    assert.equal(copy.pro.offer.term.toLowerCase().includes('un solo pago'), false)
    assert.equal(copy.pro.offer.free.denoise, '')
    assert.equal(copy.pro.offer.free.batch, '')
    assert.equal(copy.pro.offer.free.collage, '')
    assert.equal(copy.pro.offer.free.editor, '')
    assert.equal(copy.pro.offer.free.upscale2.length > 8, true)
    assert.equal(copy.pro.offer.features.denoise.title.length > 8, true)
    assert.equal(copy.pro.offer.features.upscale4.title.length > 8, true)
  }
  assert.equal(editorCopy('en').pro.offer.price, '29 €, one-time payment')
  assert.equal(editorCopy('es').pro.offer.price, '29 €, pago único')
  assert.equal(editorCopy('en').pro.offer.term, 'Lifetime access. Future Creator features included.')
  assert.equal(editorCopy('es').pro.offer.term, 'Acceso de por vida. Incluye las futuras funciones de Creator.')
  assert.equal(editorCopy('en').pro.offer.buy, 'Buy Creator')
  assert.equal(editorCopy('es').pro.offer.buy, 'Comprar Creator')
  assert.equal(editorCopy('en').pro.offer.haveKey, 'I already have a key')
  assert.equal(editorCopy('es').coffeeTip.action, 'Invítame a un café')
})

test('sample preview files stay on this site', async () => {
  const { access } = await import('node:fs/promises')
  await access('public/site/results/denoise-before.webp')
  await access('public/site/results/denoise-after.webp')
  await access('public/site/results/upscale-before.webp')
  await access('public/site/results/upscale-after.webp')
})

test('unlock and checkout keep the existing analytics events', () => {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props: props ? { ...props } : undefined })
  })
  trackProUnlockClicked('denoiseExport')
  trackCreatorCtaClick('pro')
  trackProUnlockClicked('upscale4')
  assert.equal(events[0]?.name, 'pro_unlock_clicked')
  assert.equal(events[0]?.props?.source, 'denoiseExport')
  assert.equal(events[1]?.name, 'creator_cta_click')
  assert.equal(events[1]?.props?.source, 'pro')
  assert.equal(events[2]?.name, 'pro_unlock_clicked')
  assert.equal(events[2]?.props?.source, 'upscale4')
  setAnalyticsTransportForTests(null)
})
