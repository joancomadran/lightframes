import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout: filmstrip column and export dialog side by side')
  await page.addInitScript(() => localStorage.setItem('lightframes:survey', '{"status":"never"}'))
})

test('without Creator, AI upscale offers 2× and marks 4× as Creator', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Loaded 1 image/)
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  const upscale = dialog.getByRole('group', { name: 'Upscale' })

  await upscale.getByRole('button', { name: '2×', exact: true }).click()
  await expect(upscale.getByRole('button', { name: '2×', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.locator('.creator-strip')).toContainText('4× upscale, AI on batches')

  // 4× opens the Creator dialog instead of switching.
  await upscale.getByRole('button', { name: '4×, Creator' }).click()
  const creator = page.getByRole('dialog', { name: /Lightframes Creator/ })
  await expect(creator.getByText('Upscale this photo 4×')).toBeVisible()
  await creator.locator('.creator-offer__close').click()
  await expect(upscale.getByRole('button', { name: '2×', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('without Creator, AI on several photos at once is locked', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Try sample photos' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/^Loaded \d+ images$/)
  const items = page.locator('.filmstrip__item')
  await items.nth(0).click()
  await items.nth(1).click({ modifiers: ['Shift'] })
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  await expect(dialog.getByRole('heading', { name: 'Export 2 photos' })).toBeVisible()
  await expect(dialog.locator('.creator-strip')).toHaveText(/AI on several photos at once needs Creator/)
  const upscale = dialog.getByRole('group', { name: 'Upscale' })
  await expect(upscale.getByRole('button', { name: '2×, Creator' })).toBeVisible()
  await expect(upscale.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true')
  const denoise = dialog.getByRole('group', { name: 'AI noise reduction' })
  await denoise.getByRole('button', { name: 'On, Creator' }).click()
  await expect(page.getByRole('dialog', { name: /Lightframes Creator/ })).toBeVisible()
  await page.getByRole('dialog', { name: /Lightframes Creator/ }).locator('.creator-offer__close').click()
  await expect(denoise.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: test.info().outputPath('export-batch-locked.png') })
})
