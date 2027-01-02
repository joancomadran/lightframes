/**
 * What dist/sw.js is allowed to precache.
 *
 * Vercel cleanUrls answers every `*.html` request with a 308 and then the
 * extensionless URL. Precaching each marketing page therefore costs two CDN
 * requests per service-worker install, and the editor shell was one of them.
 * The precache is the offline editor: its two shells, stored as clean URLs,
 * and the hashed assets those shells actually load.
 */

/** App shells. `build.format: 'file'` writes these as HTML on disk. */
export const EDITOR_SHELLS = ['editor.html', 'es/editor.html']

/** Icons and the manifest the editor document and the web manifest point at. */
const ROOT_ASSETS = [
  'favicon.svg',
  'apple-touch-icon.png',
  'manifest.webmanifest',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'maskable-512x512.png',
]

/**
 * Astro/Vite content hashes (`EditorRoot.CDCFUTxp.js`, `libraw-CKnqEbQ6.wasm`).
 * Workbox must not append `__WB_REVISION__` to these: the page already requested
 * the same URL, and a second query string is a CDN request the HTTP cache cannot satisfy.
 */
export const HASHED_ASSET = /[.-][A-Za-z0-9_-]{8}\./

const ASSET_NAME = '[A-Za-z0-9_.@+-]+\\.(?:js|css|wasm|woff2|svg|png|webmanifest)'

/** Clean URL stored in the precache. Never a path that Vercel would redirect. */
export function cleanShellUrl(url) {
  if (url === 'editor.html') return 'editor'
  if (url === 'es/editor.html') return 'es/editor'
  return null
}

/**
 * Asset URLs named by a built file. `fromUrl` is the dist-relative path of that
 * file, so `./chunk.js` stays inside its directory.
 */
export function assetReferences(source, fromUrl) {
  const found = new Set()
  const dir = fromUrl.includes('/') ? fromUrl.slice(0, fromUrl.lastIndexOf('/') + 1) : ''
  for (const match of source.matchAll(new RegExp(`/_astro/${ASSET_NAME}`, 'g'))) found.add(match[0].slice(1))
  for (const match of source.matchAll(new RegExp(`(?:^|[^\\w.-])\\./(${ASSET_NAME})`, 'g'))) found.add(dir + match[1])
  const roots = ROOT_ASSETS.join('|').replaceAll('.', '\\.')
  for (const match of source.matchAll(new RegExp(`/(?:${roots})`, 'g'))) found.add(match[0].slice(1))
  return [...found]
}

/**
 * The interface's own fonts. Every other font file is a Text studio font (~1.6 MB in all):
 * those are fetched the first time a design uses them and kept by a runtime cache.
 */
const UI_FONT = /(?:^|\/)(?:figtree|bricolage-grotesque)-[^/]*\.woff2$/

export function isOnDemandFont(url) {
  return url.endsWith('.woff2') && !UI_FONT.test(url)
}

/**
 * Chunks the first editor visit should not download: the HEIC decoder and the
 * 3D photo runtime. The model catalog URL `/models/depth-anything-v2-…` is not
 * a marker: that path is also in the editor shell, and treating it as lazy
 * drops EditorRoot from the offline precache.
 */
export function isLazyEditorChunk(url, source) {
  if (!url.endsWith('.js')) return false
  // The WebGPU ONNX build is fetched with the 3D runtime. Upscale inlines its own copy.
  if (url.includes('ort.webgpu')) return true
  return (
    source.includes('HEIF image not found') ||
    source.includes('img-auto-parallax') ||
    source.includes('createParallaxRenderer')
  )
}

/**
 * Dist-relative URLs the editor needs offline, including the shell HTML files
 * (still with `.html`, matching the files on disk). Lazy chunks are omitted so
 * their wasm stays out of the precache.
 *
 * `readFile(relativePath)` returns UTF-8, or null when the path is missing or binary.
 * `isLazy(relativePath, source)` is the existing HEIC / 3D / WebGPU exclusion.
 */
export function collectEditorPrecacheUrls(readFile, isLazy = () => false) {
  const urls = new Set(EDITOR_SHELLS)
  const queue = [...EDITOR_SHELLS]
  const walked = new Set()
  while (queue.length) {
    const url = queue.pop()
    if (walked.has(url)) continue
    walked.add(url)
    if (/\.(?:wasm|woff2|png|svg)$/.test(url)) continue
    const source = readFile(url)
    if (source == null) continue
    if (url.endsWith('.js') && isLazy(url, source)) {
      urls.delete(url)
      continue
    }
    for (const next of assetReferences(source, url)) {
      if (urls.has(next) || isOnDemandFont(next)) continue
      const nextSource = next.endsWith('.js') ? readFile(next) : null
      if (nextSource != null && isLazy(next, nextSource)) continue
      urls.add(next)
      queue.push(next)
    }
  }
  return urls
}

/**
 * Drop everything the editor does not load, and store the shells as `/editor`
 * and `/es/editor` so the install fetch is not a redirect.
 */
export function editorPrecacheManifest(entries, editorUrls) {
  const warnings = []
  const manifest = []
  for (const entry of entries) {
    if (!editorUrls.has(entry.url)) continue
    if (entry.url.endsWith('.html')) {
      const url = cleanShellUrl(entry.url)
      if (!url) continue
      manifest.push({ ...entry, url })
      continue
    }
    manifest.push(entry)
  }
  for (const shell of EDITOR_SHELLS) {
    if (!manifest.some((entry) => entry.url === cleanShellUrl(shell))) {
      warnings.push(`editor shell ${shell} was not precached`)
    }
  }
  if (manifest.some((entry) => entry.url.endsWith('.html'))) warnings.push('precache manifest still contains a .html URL')
  return { manifest, warnings }
}
