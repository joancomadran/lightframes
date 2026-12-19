import { expect, test, type Page } from '@playwright/test'

const KEY = 'correct-horse-battery'

function day(offset: number): string {
  return new Date(Date.UTC(2026, 11, 14) - offset * 86_400_000).toISOString()
}

/** Sample numbers shaped like /api/stats. They exercise every card; they are not real traffic. */
function sampleStats(days: number) {
  const points = (base: number) =>
    Array.from({ length: days }, (_, i) => ({
      date: day(days - 1 - i).slice(0, 10),
      count: Math.round(base * (1.5 + Math.sin(i / 2))),
      visitors: Math.round(base * (1 + Math.sin(i / 2) * 0.4) + i),
    }))
  const rows = (pairs: [string, number][]) => pairs.map(([name, count]) => ({ name, count, visitors: Math.round(count * 0.7) }))
  return {
    generatedAt: '2026-12-14T15:30:00.000Z',
    days,
    since: day(days - 1),
    until: '2026-12-14T15:30:00.000Z',
    totals: { pageviews: 5210, visitors: 1830 },
    daily: points(120),
    editorDaily: points(70),
    photoDaily: points(55),
    exportDaily: points(28),
    returningDaily: points(12),
    lists: {
      events: rows([
        ['editor_opened', 1400],
        ['photo_loaded', 2600],
        ['export_completed', 1900],
        ['returning_visit', 310],
        ['survey_shown', 90],
        ['ads_hidden', 4],
        ['photo_load_failed', 400],
      ]).map((row) =>
        row.name === 'editor_opened'
          ? { ...row, visitors: 980 }
          : row.name === 'photo_loaded'
            ? { ...row, visitors: 760 }
            : row.name === 'export_completed'
              ? { ...row, visitors: 410 }
              : row,
      ),
      tools: rows([
        ['adjustments', 640],
        ['crop', 410],
        ['presets', 300],
        ['remove_objects', 120],
        ['collage', 90],
      ]),
      referrers: rows([
        ['(none)', 900],
        ['www.google.com', 600],
        ['www.reddit.com', 140],
      ]),
      countries: rows([
        ['ES', 700],
        ['US', 400],
      ]),
      devices: rows([
        ['desktop', 1100],
        ['mobile', 700],
      ]),
      os: rows([
        ['Mac', 600],
        ['iOS', 500],
      ]),
      pages: rows([
        ['/es/editor', 1200],
        ['/', 900],
      ]),
      visitType: rows([
        ['new', 1100],
        ['returning', 300],
      ]),
      returning: rows([
        ['1', 120],
        ['2-7', 110],
        ['8-30', 60],
        ['30+', 20],
      ]),
      survey: rows([
        ['hobby', 14],
        ['pro', 3],
      ]),
      fileTypes: rows([
        ['jpeg', 1700],
        ['raw', 600],
      ]),
      exportFormats: rows([['jpeg', 1500]]),
      batchSizes: rows([['1', 1500]]),
      ai: rows([['remove_objects', 110]]),
      aiFailed: [],
      loadFailTypes: rows([['heic', 40], ['cr3', 12]]),
      loadFailReasons: rows([['decode_error', 45], ['unsupported', 7]]),
      presets: rows([['builtin', 260]]),
      creator: rows([['filmstrip', 30]]),
      proUnlock: [],
    },
    missing: [],
  }
}

async function mockStats(page: Page) {
  const seen: { days: string | null; auth: string | null }[] = []
  await page.route('**/api/stats?*', async (route) => {
    const url = new URL(route.request().url())
    const auth = route.request().headers().authorization ?? null
    seen.push({ days: url.searchParams.get('days'), auth })
    if (auth !== `Bearer ${KEY}`) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{"ok":false,"error":"unauthorized"}' })
      return
    }
    const days = Number(url.searchParams.get('days'))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, cached: false, stats: sampleStats(days) }),
    })
  })
  return seen
}

test('/stats asks for the key, shows the dashboard, switches range and logs out', async ({ page }) => {
  const seen = await mockStats(page)
  await page.goto('/stats')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')

  await page.getByLabel('Clave').fill('wrong-key')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toHaveText('Clave incorrecta.')

  await page.getByLabel('Clave').fill(KEY)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Usuarios diarios' })).toBeVisible()
  await expect(page.getByText('Visitantes web').first()).toBeVisible()
  await expect(page.locator('.stats-kpi').filter({ hasText: 'Exportan' })).toContainText('410')
  await expect(page.locator('.stats-kpi').filter({ hasText: 'Vuelven al editor' })).toContainText('21 %')
  await expect(page.locator('.stats-bars').getByText('Recorte', { exact: true })).toBeVisible()
  await expect(page.getByText('Directo / sin referencia')).toBeVisible()
  await expect(page.getByText('Borrar objetos (IA)')).toBeVisible()
  const problems = page.locator('.stats-card').filter({ hasText: 'Problemas' })
  await expect(problems).toContainText('Fallan 13 % de los intentos')
  await expect(problems.getByText('HEIC', { exact: true })).toBeVisible()
  await expect(problems.getByText('No se pudo decodificar')).toBeVisible()
  expect(seen.at(-1)).toEqual({ days: '30', auth: `Bearer ${KEY}` })

  await page.getByRole('button', { name: '7 días' }).click()
  await expect(page.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => seen.at(-1)?.days).toBe('7')

  // The key is remembered on this device until "Salir".
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Usuarios diarios' })).toBeVisible()
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page.getByLabel('Clave')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:stats-key'))).toBeNull()
})

test('/stats explains missing configuration', async ({ page }) => {
  await page.route('**/api/stats?*', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"error":"unavailable"}' }),
  )
  await page.goto('/stats')
  await page.getByLabel('Clave').fill(KEY)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('STATS_KEY')
})
