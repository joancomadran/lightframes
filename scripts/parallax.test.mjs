import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  DEPTH_ANYTHING_SHA256,
  DEPTH_ANYTHING_URL,
  FASTDEPTH_SHA256,
  FASTDEPTH_URL,
  PARALLAX_ASPECTS,
  clampAmplitude,
  clampDuration,
  coverPlacement,
  frameCount,
  gifSize,
  loopOffset,
  modelHashForUrl,
  parallaxBlockReason,
  parallaxModelSpec,
  parallaxStrength,
  sha256Hex,
} from '../src/lib/parallax.ts'
import { trackParallaxExported, setAnalyticsTransportForTests } from '../src/lib/analytics.ts'

test('depth models are same-origin paths with the published checksums', () => {
  const spec = parallaxModelSpec()
  assert.equal(spec.url, DEPTH_ANYTHING_URL)
  assert.equal(spec.fallback?.url, FASTDEPTH_URL)
  assert.equal(spec.url.startsWith('/models/'), true)
  assert.equal(spec.fallback?.url.startsWith('/models/'), true)
  assert.equal(JSON.stringify(spec).includes('http'), false)
  assert.equal(spec.requiresF16, true)
  assert.equal(spec.fallback?.requiresF16, undefined)

  const hash = (path) => createHash('sha256').update(readFileSync(new URL(`../public${path}`, import.meta.url))).digest('hex')
  assert.equal(hash(DEPTH_ANYTHING_URL), DEPTH_ANYTHING_SHA256)
  assert.equal(hash(FASTDEPTH_URL), FASTDEPTH_SHA256)
})

test('the parallax runtime never points the model at a third-party host', () => {
  const runtime = readFileSync(new URL('../src/lib/parallaxRuntime.ts', import.meta.url), 'utf8')
  assert.equal(runtime.includes('huggingface.co'), false)
  assert.equal(runtime.includes('vgpu.sh'), false)
  assert.equal(runtime.includes('jsdelivr'), false)
  assert.match(runtime, /import\('img-auto-parallax'\)/)
  assert.match(runtime, /installVerifiedModelFetch\(\)/)
  assert.match(runtime, /cacheModel: 'cache-api'/)
  assert.match(runtime, /sha256Hex/)

  const config = readFileSync(new URL('../astro.config.mjs', import.meta.url), 'utf8')
  assert.match(config, /self-host-parallax-models/)
  assert.match(config, /huggingface\.co\/onnx-community/)
  assert.match(config, /vgpu\.sh\/models\/depth/)
  assert.match(config, /\/models\/depth-anything-v2-small-q4f16\.onnx/)
  assert.match(config, /\/models\/fastdepth-320x256\.onnx/)
})

test('depth model bytes are checked against the pinned sha-256', async () => {
  const sample = new TextEncoder().encode('lightframes')
  assert.equal(await sha256Hex(sample), createHash('sha256').update(sample).digest('hex'))
  assert.equal(
    modelHashForUrl('https://www.lightframes.si/models/depth-anything-v2-small-q4f16.onnx'),
    DEPTH_ANYTHING_SHA256,
  )
  assert.equal(modelHashForUrl('/models/fastdepth-320x256.onnx'), FASTDEPTH_SHA256)
  assert.equal(modelHashForUrl('https://huggingface.co/onnx-community/model.onnx'), null)

  const fastdepth = readFileSync(new URL(`../public${FASTDEPTH_URL}`, import.meta.url))
  let payload = new Uint8Array([1, 2, 3, 4])
  const nativeFetch = globalThis.fetch
  const nativeCaches = globalThis.caches
  globalThis.fetch = async () => new Response(payload)
  let cached = new Response(payload, { headers: { 'x-img-auto-parallax-url': FASTDEPTH_URL } })
  const deleted = []
  const libraryCache = {
    match: async () => cached,
    delete: async (request) => {
      deleted.push(request)
      return true
    },
    put: async () => {},
  }
  globalThis.caches = {
    open: async (name) => (name === 'img-auto-parallax' ? libraryCache : { match: async () => null }),
  }
  const { installVerifiedModelFetch } = await import('../src/lib/parallaxRuntime.ts')
  installVerifiedModelFetch()

  const rejected = await fetch(FASTDEPTH_URL)
  assert.equal(rejected.status, 422)

  payload = fastdepth
  const accepted = await fetch(`https://www.lightframes.si${FASTDEPTH_URL}`)
  assert.equal(accepted.status, 200)
  assert.equal((await accepted.arrayBuffer()).byteLength, fastdepth.byteLength)

  const cache = await caches.open('img-auto-parallax')
  assert.equal(await cache.match('/__img-auto-parallax/models/slot'), undefined)
  assert.equal(deleted.length, 1)

  cached = new Response(fastdepth, { headers: { 'x-img-auto-parallax-url': FASTDEPTH_URL } })
  const hit = await cache.match('/__img-auto-parallax/models/slot')
  assert.equal(hit?.status, 200)
  assert.equal((await hit.arrayBuffer()).byteLength, fastdepth.byteLength)

  globalThis.fetch = nativeFetch
  globalThis.caches = nativeCaches

  const about = readFileSync(new URL('../src/content/pages/es/about.md', import.meta.url), 'utf8')
  assert.match(
    about,
    /ampliación con IA al exportar, un modo de collage y carrusel continuo para Instagram, y un efecto de foto 3D con paralaje/,
  )
  const aboutEn = readFileSync(new URL('../src/content/pages/en/about.md', import.meta.url), 'utf8')
  assert.match(aboutEn, /AI upscaling on export, a collage and seamless Instagram carousel mode, and a 3D parallax photo effect/)
})

test('a loop starts and ends on the same pose', () => {
  for (const path of ['horizontal', 'circle', 'zoom']) {
    const start = loopOffset(path, 0, 0.8)
    const end = loopOffset(path, 1, 0.8)
    assert.ok(Math.abs(start.x - end.x) < 1e-9)
    assert.ok(Math.abs(start.y - end.y) < 1e-9)
    assert.ok(Math.abs(start.scale - end.scale) < 1e-9)
  }
  const flat = loopOffset('circle', 0.25, 0)
  assert.deepEqual(flat, { x: 0, y: 0, scale: 1 })
  const side = loopOffset('horizontal', 0.25, 1)
  assert.ok(Math.abs(side.x - 1) < 1e-12)
  assert.equal(side.y, 0)
  const orbit = loopOffset('circle', 0, 0.5)
  assert.ok(Math.abs(orbit.x * orbit.x + orbit.y * orbit.y - 0.25) < 1e-12)
  const zoom = loopOffset('zoom', 0.5, 1)
  assert.equal(zoom.x, 0)
  assert.equal(zoom.y, 0)
  assert.ok(zoom.scale > 1)
  assert.ok(Math.abs(parallaxStrength(0) - 0.02) < 1e-12)
  assert.ok(Math.abs(parallaxStrength(1) - 0.12) < 1e-12)
  assert.equal(clampAmplitude(4), 1)
  assert.equal(clampDuration(1), 3)
  assert.equal(clampDuration(9), 6)
  assert.equal(frameCount(4, 30), 120)
})

test('instagram frames and gif sizes stay even', () => {
  assert.deepEqual(PARALLAX_ASPECTS['1:1'], { width: 1080, height: 1080 })
  assert.deepEqual(PARALLAX_ASPECTS['4:5'], { width: 1080, height: 1350 })
  assert.deepEqual(PARALLAX_ASPECTS['9:16'], { width: 1080, height: 1920 })
  const gif = gifSize(1080, 1920)
  assert.equal(gif.width % 2, 0)
  assert.equal(gif.height % 2, 0)
  assert.ok(Math.max(gif.width, gif.height) <= 480)
  const place = coverPlacement(100, 100, 1080, 1080, 1)
  assert.equal(place.dw, 1080)
  assert.equal(place.dx, 0)
})

test('support fails closed without a secure context or WebGPU', () => {
  assert.equal(parallaxBlockReason({ secure: false, webgpu: true }), 'insecure')
  assert.equal(parallaxBlockReason({ secure: true, webgpu: false }), 'webgpu')
  assert.equal(parallaxBlockReason({ secure: true, webgpu: true }), null)
})

test('parallax export analytics is parallax_exported', () => {
  const events = []
  setAnalyticsTransportForTests((name, props) => {
    events.push({ name, props })
  })
  trackParallaxExported('mp4')
  trackParallaxExported('gif')
  assert.deepEqual(events, [
    { name: 'parallax_exported', props: { format: 'mp4' } },
    { name: 'parallax_exported', props: { format: 'gif' } },
  ])
  setAnalyticsTransportForTests(null)
})

test('tool pages promise no uploads and pair the same key', () => {
  const en = readFileSync(new URL('../src/content/tools/en/parallax.md', import.meta.url), 'utf8')
  const es = readFileSync(new URL('../src/content/tools/es/parallax.md', import.meta.url), 'utf8')
  assert.match(en, /title: "3D Photo Effect Online Free \(Parallax\)"/)
  assert.match(es, /title: "Efecto Foto 3D Online Gratis \(Parallax\)"/)
  assert.match(en, /slug: 3d-photo-effect/)
  assert.match(es, /slug: efecto-foto-3d/)
  assert.match(en, /key: parallax/)
  assert.match(es, /key: parallax/)
  assert.equal((en.match(/q: "/g) ?? []).length, 5)
  assert.equal((es.match(/q: "/g) ?? []).length, 5)
  assert.match(en, /No uploads/)
  assert.match(es, /Sin subir nada/)
  assert.equal(en.toLowerCase().includes('100% private'), false)
  assert.equal(es.toLowerCase().includes('100 % privado'), false)
  assert.equal(es.toLowerCase().includes('100% privado'), false)
})
