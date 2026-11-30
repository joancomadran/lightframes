import { expect, test, type Page } from '@playwright/test'

async function openSample(page: Page, spanish: boolean) {
  await page.goto(spanish ? '/es/editor' : '/editor')
  await page.getByRole('button', { name: spanish ? 'Abrir la foto de ejemplo Pagoda' : 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(spanish ? '1 imagen cargada' : 'Loaded 1 image')
}

async function exportActive(page: Page, spanish: boolean) {
  const label = spanish ? 'Exportar' : 'Export'
  const dialogName = spanish ? 'Opciones de exportación' : 'Export options'
  await page.getByRole('banner').getByRole('button', { name: label, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: dialogName })
  await dialog.getByRole('button', { name: label, exact: true }).click()
  await expect(page.locator('.toolbar__status')).toContainText(spanish ? 'Exportado' : 'Exported')
  await expect(dialog).toHaveCount(0)
}

test('the star card waits until the second export, then Escape dismisses it for good', async ({ page }) => {
  await page.goto('/editor')
  await openSample(page, false)

  const card = page.getByRole('dialog', { name: /Enjoying Lightframes/ })
  await exportActive(page, false)
  await expect(card).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toBe(JSON.stringify({ exports: 1 }))

  await exportActive(page, false)
  await expect(card).toBeVisible()
  const link = card.getByRole('link', { name: 'Star on GitHub' })
  await expect(link).toHaveAttribute('href', 'https://github.com/joancomadran/lightframes')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener')
  await expect(card).toBeFocused()

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1)

  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"dismissed"')

  await exportActive(page, false)
  await expect(card).toHaveCount(0)
})

test('a click records the star and the Spanish card uses the Spanish copy', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:star-nudge', JSON.stringify({ exports: 1 }))
  })
  await openSample(page, true)
  await exportActive(page, true)

  const card = page.getByRole('dialog', {
    name: '¿Te gusta Lightframes? Es gratis y open source. Una estrella en GitHub ayuda mucho.',
  })
  await expect(card).toBeVisible()
  const link = card.getByRole('link', { name: 'Dar estrella en GitHub' })
  await expect(link).toHaveAttribute('href', 'https://github.com/joancomadran/lightframes')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener')

  const popupPromise = page.waitForEvent('popup')
  await link.click()
  const popup = await popupPromise
  await popup.close()

  await expect(card).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"clicked"')
})

test('a later calendar day updates the visit record without adding a cookie', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'lightframes:visits',
      JSON.stringify({ first: '2020-01-01', last: '2020-01-01' }),
    )
  })
  await page.goto('/editor')
  // The island hydrates after load, and the visit write happens in that effect.
  await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:visits')))
    .not.toContain('"last":"2020-01-01"')
  const after = await page.evaluate(() => ({
    visits: localStorage.getItem('lightframes:visits'),
    cookies: document.cookie,
  }))
  const stored = JSON.parse(after.visits ?? '{}') as { first?: string; last?: string }
  expect(stored.first).toBe('2020-01-01')
  expect(stored.last).not.toBe('2020-01-01')
  expect(stored.last).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(after.cookies).not.toContain('lightframes')
})
