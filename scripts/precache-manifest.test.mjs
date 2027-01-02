import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  HASHED_ASSET,
  assetReferences,
  cleanShellUrl,
  collectEditorPrecacheUrls,
  editorPrecacheManifest,
  isLazyEditorChunk,
} from '../src/lib/precacheManifest.js'

test('shells are stored as the clean URLs Vercel serves', () => {
  assert.equal(cleanShellUrl('editor.html'), 'editor')
  assert.equal(cleanShellUrl('es/editor.html'), 'es/editor')
  assert.equal(cleanShellUrl('terms.html'), null)
  assert.equal(cleanShellUrl('index.html'), null)
})

test('hashed asset names are recognised and shells are not', () => {
  assert.equal(HASHED_ASSET.test('_astro/EditorRoot.CDCFUTxp.js'), true)
  assert.equal(HASHED_ASSET.test('_astro/libraw-CKnqEbQ6.wasm'), true)
  assert.equal(HASHED_ASSET.test('editor.html'), false)
  assert.equal(HASHED_ASSET.test('favicon.svg'), false)
  assert.equal(HASHED_ASSET.test('pwa-512x512.png'), false)
})

test('asset references keep relative chunks in their directory', () => {
  const source = [
    'component-url="/_astro/EditorRoot.CDCFUTxp.js"',
    'src:url(/_astro/figtree-latin-wght-normal.D_ZTVpCC.woff2)',
    'new Worker(new URL("/_astro/develop.worker-PgrYvmET.js", import.meta.url))',
    'href="/favicon.svg"',
  ].join('\n')
  assert.deepEqual(assetReferences(source, 'editor.html').sort(), [
    '_astro/EditorRoot.CDCFUTxp.js',
    '_astro/develop.worker-PgrYvmET.js',
    '_astro/figtree-latin-wght-normal.D_ZTVpCC.woff2',
    'favicon.svg',
  ])
  assert.deepEqual(assetReferences('import("./react.uDSBQ6r7.js")', '_astro/EditorRoot.CDCFUTxp.js'), [
    '_astro/react.uDSBQ6r7.js',
  ])
})

test('the precache keeps the editor graph and never a redirecting html url', () => {
  const files = {
    'editor.html': '<link rel="stylesheet" href="/_astro/EditorRoot.B19E033z.css"><script src="/_astro/EditorRoot.CDCFUTxp.js">',
    'es/editor.html': '<script src="/_astro/EditorRoot.CDCFUTxp.js">',
    '_astro/EditorRoot.CDCFUTxp.js': 'import("./useEditorSession.D1VLqYaH.js"); import("./heic-to.B6FBLvWN.js")',
    '_astro/useEditorSession.D1VLqYaH.js': 'new URL("/_astro/develop.worker-PgrYvmET.js", import.meta.url)',
    '_astro/develop.worker-PgrYvmET.js': '/* pipeline */',
    '_astro/heic-to.B6FBLvWN.js': 'HEIF image not found',
    '_astro/EditorRoot.B19E033z.css': 'body{}',
    'terms.html': '<p>terms</p>',
  }
  const isLazy = (_url, source) => source.includes('HEIF image not found')
  const urls = collectEditorPrecacheUrls((path) => files[path] ?? null, isLazy)
  assert.equal(urls.has('terms.html'), false)
  assert.equal(urls.has('_astro/heic-to.B6FBLvWN.js'), false)
  assert.equal(urls.has('_astro/develop.worker-PgrYvmET.js'), true)
  const entries = [...urls].map((url) => ({ url, revision: 'rev' }))
  entries.push({ url: 'terms.html', revision: 'rev' }, { url: '_astro/Footer.abc.js', revision: null })
  const { manifest, warnings } = editorPrecacheManifest(entries, urls)
  assert.deepEqual(warnings, [])
  assert.equal(manifest.some((entry) => entry.url.endsWith('.html')), false)
  assert.equal(manifest.some((entry) => entry.url === 'terms.html'), false)
  assert.equal(manifest.some((entry) => entry.url === 'editor'), true)
  assert.equal(manifest.some((entry) => entry.url === 'es/editor'), true)
  assert.equal(manifest.some((entry) => entry.url === '_astro/develop.worker-PgrYvmET.js'), true)
  assert.equal(manifest.some((entry) => entry.url === '_astro/Footer.abc.js'), false)
})

test('the editor shell stays precached when it names the depth model file', () => {
  assert.equal(
    isLazyEditorChunk('_astro/EditorRoot.CDCFUTxp.js', 'url:`/models/depth-anything-v2-small-q4f16.onnx`'),
    false,
  )
  assert.equal(isLazyEditorChunk('_astro/heic-to.B6FBLvWN.js', 'HEIF image not found'), true)
  assert.equal(isLazyEditorChunk('_astro/dist.B-bDxPgY.js', 'img-auto-parallax'), true)
  assert.equal(isLazyEditorChunk('_astro/ort.webgpu.bundle.min.IxV_4kCV.js', ''), true)
})

test('a missing editor shell is reported', () => {
  const { warnings } = editorPrecacheManifest([{ url: 'favicon.svg', revision: 'a' }], new Set(['favicon.svg']))
  assert.ok(warnings.some((warning) => warning.includes('editor.html')))
  assert.ok(warnings.some((warning) => warning.includes('es/editor.html')))
})

function precacheEntries(swText) {
  const marker = swText.indexOf('precacheAndRoute(')
  const arr = swText.indexOf('[{url:', marker === -1 ? 0 : marker)
  let depth = 0
  let end = arr
  for (; end < swText.length; end++) {
    if (swText[end] === '[') depth++
    else if (swText[end] === ']') {
      depth--
      if (depth === 0) {
        end++
        break
      }
    }
  }
  return JSON.parse(swText.slice(arr, end).replace(/([{,])([a-zA-Z0-9_]+):/g, '$1"$2":'))
}

test('the built service worker precaches the editor without html redirects', { skip: !existsSync('dist/sw.js') }, () => {
  const entries = precacheEntries(readFileSync('dist/sw.js', 'utf8'))
  assert.ok(entries.length < 50, `expected a small precache, got ${entries.length}`)
  assert.ok(entries.length > 8, `expected the editor shell and its assets, got ${entries.length}`)
  assert.equal(entries.some((entry) => String(entry.url).endsWith('.html')), false)
  assert.ok(entries.some((entry) => entry.url === 'editor'))
  assert.ok(entries.some((entry) => entry.url === 'es/editor'))
  const shell = entries.find((entry) => entry.url === 'editor')
  assert.equal(typeof shell.revision, 'string')
  const hashed = entries.filter((entry) => HASHED_ASSET.test(entry.url))
  assert.ok(hashed.length > 0)
  assert.ok(hashed.every((entry) => entry.revision == null))
  assert.equal(entries.some((entry) => entry.url.includes('terms')), false)
  assert.equal(entries.some((entry) => entry.url.includes('ort.webgpu')), false)
  assert.equal(entries.some((entry) => entry.url.includes('heic-to')), false)
  const html = readFileSync('dist/editor.html', 'utf8')
  const editorRoot = html.match(/component-url="\/(_astro\/EditorRoot\.[^"]+\.js)"/)
  assert.ok(editorRoot, 'editor.html names the EditorRoot script')
  assert.ok(
    entries.some((entry) => entry.url === editorRoot[1]),
    `expected ${editorRoot[1]} in the offline precache`,
  )
})
