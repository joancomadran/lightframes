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

/** Pretend the modal last showed on an earlier day, so the next export may show it again. */
async function moveToNextDay(page: Page) {
  await page.evaluate(() => {
    const key = 'lightframes:star-nudge'
    const state = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
    localStorage.setItem(key, JSON.stringify({ ...state, shownOn: '2020-01-01' }))
  })
}

test('the thank-you modal opens once a day after an export, and Escape closes it', async ({ page }) => {
  await page.goto('/editor')
  await openSample(page, false)

  const modal = page.getByRole('dialog', { name: 'Enjoying Lightframes?' })
  await exportActive(page, false)
  await expect(modal).toBeVisible()
  await expect(modal).toHaveAttribute('aria-modal', 'true')
  const star = modal.getByRole('link', { name: 'Star on GitHub' })
  await expect(star).toHaveAttribute('href', 'https://github.com/joancomadran/lightframes')
  await expect(star).toHaveAttribute('target', '_blank')
  const coffee = modal.getByRole('link', { name: 'Buy me a coffee' })
  await expect(coffee).toHaveAttribute('href', 'https://buymeacoffee.com/devcoma')
  await expect(coffee).toHaveAttribute('target', '_blank')
  await expect(modal.locator('.star-nudge__card')).toBeFocused()

  // Centred in the viewport, without horizontal overflow (measured once the entrance animation ends).
  await modal.locator('.star-nudge__card').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const box = await modal.locator('.star-nudge__card').boundingBox()
  const viewport = page.viewportSize()!
  expect(Math.abs(box!.x + box!.width / 2 - viewport.width / 2)).toBeLessThan(2)
  expect(Math.abs(box!.y + box!.height / 2 - viewport.height / 2)).toBeLessThan(2)
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1)
  await page.screenshot({ path: test.info().outputPath('thank-you-modal.png') })

  await page.keyboard.press('Escape')
  await expect(modal).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"dismissed"')

  // Same day: the export goes through and the modal stays away.
  await exportActive(page, false)
  await expect(modal).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('lightframes:star-nudge') ?? '{}').exports))
    .toBe(2)

  // The third export, on a later day: the feedback question takes the modal's place, once.
  await moveToNextDay(page)
  await exportActive(page, false)
  const ask = page.getByRole('dialog', { name: 'One quick question' })
  await expect(ask).toBeVisible()
  await expect(modal).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(ask).toHaveCount(0)

  await moveToNextDay(page)
  await exportActive(page, false)
  await expect(modal).toBeVisible()
})

test('the Spanish modal records a star click, then a coffee click on the next export', async ({ page, context }) => {
  await openSample(page, true)
  await exportActive(page, true)

  const modal = page.getByRole('dialog', { name: '¿Te gusta Lightframes?' })
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('link', { name: 'Invítame a un café' })).toBeVisible()
  const star = modal.getByRole('link', { name: 'Dar estrella en GitHub' })
  const popupPromise = page.waitForEvent('popup')
  await star.click()
  await (await popupPromise).close()
  await expect(modal).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"clicked"')

  // A click does not stop it for good: on a later day it shows again, and the coffee link closes it too.
  await moveToNextDay(page)
  await exportActive(page, true)
  await expect(modal).toBeVisible()
  const coffeePopup = context.waitForEvent('page')
  await modal.getByRole('link', { name: 'Invítame a un café' }).click()
  await (await coffeePopup).close()
  await expect(modal).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"donated"')
})

test('Not now and the backdrop both dismiss the modal', async ({ page }) => {
  await openSample(page, false)
  const modal = page.getByRole('dialog', { name: 'Enjoying Lightframes?' })
  await exportActive(page, false)
  await modal.getByRole('button', { name: 'Not now' }).click()
  await expect(modal).toHaveCount(0)

  await moveToNextDay(page)
  await exportActive(page, false)
  await expect(modal).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(modal).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"dismissed"')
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
