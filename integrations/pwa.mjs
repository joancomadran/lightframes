import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateSW } from 'workbox-build'
import { serviceWorkerNavigationSource } from '../src/lib/swNavigation.js'

/**
 * Lazy chunks the first visit should not download: the HEIC decoder, and the
 * 3D photo runtime (img-auto-parallax, vgpu, its ONNX build). The depth models
 * are .onnx under /models and are not in the precache globs.
 */
function isLazyChunk(dir, url) {
  if (!url.endsWith('.js')) return false
  // The WebGPU ONNX build is fetched with the 3D runtime. Upscale inlines its own copy.
  if (url.includes('ort.webgpu')) return true
  try {
    const source = readFileSync(join(dir, url), 'utf8')
    return (
      source.includes('HEIF image not found') ||
      source.includes('img-auto-parallax') ||
      source.includes('depth-anything-v2') ||
      source.includes('createParallaxRenderer')
    )
  } catch {
    return false
  }
}

/**
 * Writes dist/sw.js once Astro has rendered every page, so the precache covers the
 * editor and the static pages. Same caching rules the editor had under vite-plugin-pwa.
 */
export function pwa() {
  return {
    name: 'lightframes-pwa',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const globDirectory = fileURLToPath(dir)
        const { count, size, warnings } = await generateSW({
          globDirectory,
          swDest: `${globDirectory}sw.js`,
          // Precache the LibRaw WASM so RAW decoding works offline too
          globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest,woff2}'],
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
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          manifestTransforms: [
            async (entries) => ({
              manifest: entries.filter((entry) => !isLazyChunk(globDirectory, entry.url)),
              warnings: [],
            }),
          ],
          runtimeCaching: [
            {
              // The inpainting runtime (~14 MB) is too big to precache: keep it once it has been used
              urlPattern: ({ url }) => /\/_astro\/ort-.*\.wasm$/.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'inpaint-runtime', expiration: { maxEntries: 2 } },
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
