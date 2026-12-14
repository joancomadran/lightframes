import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:survey', '{"status":"never"}')
    localStorage.setItem('lightframes:creator-card', '1')
  })
})

test('lens blur estimates depth on the device and refocuses where the photo is tapped', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout: the sections are stacked')
  test.setTimeout(120_000)
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Loaded 1 image/)
  await page.getByRole('tab', { name: 'Retouch & AI', exact: true }).click()

  const panel = page.getByRole('region', { name: 'Lens blur' })
  await panel.getByRole('button', { name: 'Add lens blur' }).click()
  await expect(panel.getByRole('button', { name: 'Pick on photo' })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByText('Focused on the nearest things in the photo.').or(panel.getByText('Tap the photo where it should be sharp.'))).toBeVisible()
  // The depth model loads and runs, then the status line goes away.
  await expect(panel.locator('.heal-status')).toHaveCount(0, { timeout: 90_000 })
  await expect(panel.getByRole('alert')).toHaveCount(0)

  const overlay = page.locator('.focus-overlay')
  const box = (await overlay.boundingBox())!
  await page.mouse.click(box.x + box.width * 0.86, box.y + box.height * 0.62)
  await expect(page.locator('.focus-overlay__marker')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Auto' })).toBeVisible()

  await panel.getByRole('button', { name: 'Remove' }).click()
  await expect(panel.getByRole('button', { name: 'Add lens blur' })).toBeVisible()
  await expect(overlay).toHaveCount(0)
})
