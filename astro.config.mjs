import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { defineConfig } from 'astro/config'
import { pwa } from './integrations/pwa.mjs'
import { includeInSitemap } from './src/site/sitemapFilter.mjs'

const outDir = new URL('./dist/', import.meta.url)

/** One id per `astro build`. Dev stays `dev` so a missing version.json never shows the banner. */
const buildId = process.argv.includes('build')
  ? `${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`
  : 'dev'

/** Short commit of this build: Vercel's, else the local checkout's, else none. */
function buildCommit() {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA
  if (fromVercel) return fromVercel.slice(0, 7)
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

/**
 * What people see: the build's UTC date and its commit, e.g. `2026.12.12 · 3d0165a`.
 * The commit tells apart two deploys on one day and says what the build is made of.
 */
function versionLabel(date, commit) {
  const pad = (n) => String(n).padStart(2, '0')
  const day = `${date.getUTCFullYear()}.${pad(date.getUTCMonth() + 1)}.${pad(date.getUTCDate())}`
  return commit ? `${day} · ${commit}` : day
}

const buildVersion = process.argv.includes('build') ? versionLabel(new Date(), buildCommit()) : 'dev'

function writeBuildVersion() {
  return {
    name: 'lightframes-build-version',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const { writeFile } = await import('node:fs/promises')
        await writeFile(new URL('version.json', dir), `${JSON.stringify({ id: buildId, version: buildVersion })}\n`)
      },
    },
  }
}

/** Built HTML of a page URL (build.format 'file': /tools/x → dist/tools/x.html), or '' if missing. */
function builtHtml(url) {
  const path = new URL(url).pathname
  try {
    return readFileSync(new URL(path === '/' ? 'index.html' : `${path.slice(1)}.html`, outDir), 'utf8')
  } catch {
    return ''
  }
}

/**
 * The sitemap is written after the pages, so the <head> of each page is the single source of truth:
 * its hreflang links (localized slugs can't be paired by path) and its JSON-LD dateModified.
 */
function serialize(item) {
  const html = builtHtml(item.url)
  const links = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, url]) => ({
    lang,
    url,
  }))
  if (links.length > 1) item.links = links
  const modified = html.match(/"dateModified":"([^"]+)"/)?.[1]
  if (modified) item.lastmod = modified
  return item
}

/**
 * img-auto-parallax's presets point at files inside the package (`new URL(..., import.meta.url)`,
 * which Vite would emit a second time) and, for the f16 fallback and MiDaS, at Hugging Face and
 * vgpu.sh. Rewrite those to the copies in /public/models so a model fetch stays on this origin.
 */
function selfHostParallaxModels() {
  return {
    name: 'self-host-parallax-models',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('img-auto-parallax') || !code.includes('MODEL_PRESETS')) return null
      return code
        .replaceAll(
          'new URL("../models/depth-anything-v2-small-q4f16.onnx", import.meta.url)',
          'new URL("/models/depth-anything-v2-small-q4f16.onnx", location.origin)',
        )
        .replaceAll(
          'new URL("../models/fastdepth-320x256.onnx", import.meta.url)',
          'new URL("/models/fastdepth-320x256.onnx", location.origin)',
        )
        .replaceAll(
          'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_q4.onnx',
          '/models/depth-anything-v2-small-q4f16.onnx',
        )
        .replaceAll(
          'https://vgpu.sh/models/depth/midas-v21-small-256.onnx',
          '/models/fastdepth-320x256.onnx',
        )
    },
  }
}

/**
 * Dev-only stand-in for the Vercel function at /api/waitlist.
 * Production stays a static site; `api/waitlist.ts` is the deployed function.
 */
function waitlistDevRoute() {
  return {
    name: 'lightframes-waitlist-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0]
        if (
          pathname !== '/api/waitlist' &&
          pathname !== '/api/recover-key' &&
          pathname !== '/api/subscribe' &&
          pathname !== '/api/welcome-unsubscribe'
        ) {
          return next()
        }
        try {
          const chunks = []
          for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
          const body = Buffer.concat(chunks)
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value)
            else if (Array.isArray(value)) headers.set(key, value.join(', '))
          }
          const recover = pathname === '/api/recover-key'
          const subscribe = pathname === '/api/subscribe'
          const unsub = pathname === '/api/welcome-unsubscribe'
          const modulePath = recover
            ? '/api/_lib/recoverKey.ts'
            : subscribe || unsub
              ? '/api/_lib/subscribe.ts'
              : '/api/_lib/waitlist.ts'
          const mod = await server.ssrLoadModule(modulePath)
          const request = new Request(new URL(req.url ?? pathname, 'http://127.0.0.1'), {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
          })
          const response = recover
            ? await mod.handleRecoverKey(request)
            : subscribe
              ? await mod.handleSubscribe(request)
              : unsub
                ? await mod.handleWelcomeUnsubscribe(request)
                : await mod.handleWaitlist(request)
          res.statusCode = response.status
          response.headers.forEach((value, key) => {
            res.setHeader(key, value)
          })
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

/** Editorial <!-- TODO … --> notes stay in the Markdown source but never reach the published HTML. */
function stripTodoComments() {
  return {
    name: 'strip-todo-comments',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const files = await readdir(dir, { recursive: true })
        await Promise.all(
          files
            .filter((file) => file.endsWith('.html'))
            .map(async (file) => {
              const path = new URL(file, dir)
              const html = await readFile(path, 'utf8')
              const clean = html.replace(/[ \t]*<!--\s*TODO[\s\S]*?-->/g, '')
              if (clean !== html) await writeFile(path, clean)
            }),
        )
      },
    },
  }
}

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://www.lightframes.si',
  // `file` + no trailing slash gives /tools/raw-photo-editor (served from .html) on Vercel and Cloudflare Pages alike
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [
    react(),
    writeBuildVersion(),
    mdx(),
    sitemap({
      filter: includeInSitemap,
      serialize,
    }),
    // Before pwa(), so the precache revisions hash the cleaned HTML
    stripTodoComments(),
    pwa(),
  ],
  vite: {
    // The editor still reads VITE_ADS_ENABLED
    envPrefix: ['VITE_', 'PUBLIC_'],
    optimizeDeps: {
      // Pre-bundling moves these packages away from the .wasm files they load relative to themselves
      exclude: ['libraw-wasm', 'onnxruntime-web', 'heic-to', 'img-auto-parallax', 'vgpu'],
    },
    define: {
      __LIGHTFRAMES_BUILD_ID__: JSON.stringify(buildId),
      __LIGHTFRAMES_VERSION__: JSON.stringify(buildVersion),
    },
    worker: {
      format: 'es',
    },
    plugins: [selfHostParallaxModels(), waitlistDevRoute()],
  },
})
