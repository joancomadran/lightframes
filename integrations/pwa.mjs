import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateSW } from 'workbox-build'
import {
  HASHED_ASSET,
  collectEditorPrecacheUrls,
  editorPrecacheManifest,
  isLazyEditorChunk,
} from '../src/lib/precacheManifest.js'
import { serviceWorkerNavigationSource } from '../src/lib/swNavigation.js'

/**
 * Writes dist/sw.js once Astro has rendered every page. The precache is only the
 * offline editor: the two shells (as clean URLs) and the hashed assets they load.
 * Marketing HTML is left for the network so an install does not request every page.
 */
export function pwa() {
  return {
    name: 'lightframes-pwa',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const globDirectory = fileURLToPath(dir)
        const readBuiltFile = (url) => {
          try {
            return readFileSync(join(globDirectory, url), 'utf8')
          } catch {
            return null
          }
        }
        const editorUrls = collectEditorPrecacheUrls(readBuiltFile, isLazyEditorChunk)
        const { count, size, warnings } = await generateSW({
          globDirectory,
          swDest: `${globDirectory}sw.js`,
          // LibRaw WASM matches the editor graph, so RAW decoding works offline too.
          // HTML is limited to the shells; editorPrecacheManifest rewrites those to clean URLs.
          globPatterns: ['**/*.{js,css,svg,png,wasm,webmanifest,woff2}', 'editor.html', 'es/editor.html'],
          globIgnores: [
            'og-image.png',
            'samples/**',
            'site/**',
            'video/**',
            '_astro/ort-*.wasm',
            '**/*.onnx',
            '**/parallax*.js',
            'version.json',
          ],
          // Hashed /_astro URLs already change when the bytes change. A revision
          // query would make the precache miss the copy the document just fetched.
          dontCacheBustURLsMatching: HASHED_ASSET,
          // The runtime is part of sw.js. A separate workbox-*.js file was revalidated
          // on every update (a CDN request, usually a 304) even with a long cache.
          inlineWorkboxRuntime: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // An already-installed worker updates in place: skipWaiting activates this
          // file, and Workbox drops precache URLs that are no longer in the manifest.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          manifestTransforms: [
            async (entries) => editorPrecacheManifest(entries, editorUrls),
          ],
          runtimeCaching: [
            {
              // The inpainting runtime (~14 MB) is too big to precache: keep it once it has been used
              urlPattern: ({ url }) => /\/_astro\/ort-.*\.wasm$/.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'inpaint-runtime', expiration: { maxEntries: 2 } },
            },
            {
              // Text studio fonts are not precached (~1.6 MB): keep each one once a design has used it
              urlPattern: ({ url }) => url.pathname.startsWith('/_astro/') && url.pathname.endsWith('.woff2'),
              handler: 'CacheFirst',
              options: { cacheName: 'design-fonts', expiration: { maxEntries: 80 } },
            },
            {
              // Demo photos are fetched on demand, then kept for offline use
              urlPattern: ({ url }) => url.pathname.startsWith('/samples/'),
              handler: 'CacheFirst',
              options: { cacheName: 'samples', expiration: { maxEntries: 10 } },
            },
          ],
        })
        // Before Workbox's fetch listener, so a navigation is not served from a stale HTML precache.
        const swPath = `${globDirectory}sw.js`
        writeFileSync(swPath, `${serviceWorkerNavigationSource()}\n${readFileSync(swPath, 'utf8')}`)
        for (const warning of warnings) logger.warn(warning)
        logger.info(`sw.js precaches ${count} files (${(size / 1024 / 1024).toFixed(1)} MB)`)
      },
    },
  }
}
