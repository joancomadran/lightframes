import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'

const dist = join(process.cwd(), 'dist')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

function resolveFile(pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '')
  if (!rel || rel.split('/').includes('..')) return null
  const direct = join(dist, rel)
  if (existsSync(direct) && statSync(direct).isFile()) return direct
  if (!extname(rel)) {
    const html = join(dist, `${rel}.html`)
    if (existsSync(html)) return html
  }
  return null
}

function startServer(htmlRequests) {
  let refuse = false
  const server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (url.pathname.endsWith('.html')) htmlRequests.push(url.pathname)
    if (refuse) {
      res.writeHead(500)
      res.end()
      return
    }
    const file = resolveFile(url.pathname)
    if (!file) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'Cache-Control': url.pathname === '/sw.js' ? 'no-store' : 'public, max-age=0',
    })
    createReadStream(file).pipe(res)
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        server,
        refuseAfterPrecache() {
          refuse = true
        },
      })
    })
  })
}

test.describe.configure({ timeout: 60_000 })

test('the editor opens offline after the first load', async ({ page }) => {
  const htmlRequests = []
  const { server, refuseAfterPrecache } = await startServer(htmlRequests)
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0

  try {
    await page.goto(`http://127.0.0.1:${port}/editor`)
    await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
    // page.waitForFunction treats a returned Promise as success, so poll via evaluate.
    // es/editor is the last precache entry; both shells mean the editor's scripts are stored.
    await expect.poll(async () => {
      return page.evaluate(async () => {
        if (!navigator.serviceWorker.controller) return false
        const names = await caches.keys()
        const precache = names.find((name) => name.includes('-precache-'))
        if (!precache) return false
        const cache = await caches.open(precache)
        const keys = await cache.keys()
        const paths = new Set(keys.map((request) => new URL(request.url).pathname))
        return paths.has('/editor') && paths.has('/es/editor')
      })
    }).toBe(true)

    refuseAfterPrecache()
    await page.reload({ waitUntil: 'commit' })
    await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
    await expect(page.getByRole('banner').getByText('Lightframes', { exact: true })).toBeVisible()
    expect(htmlRequests).toEqual([])
  } finally {
    await new Promise((resolve) => server.close(() => resolve()))
  }
})
