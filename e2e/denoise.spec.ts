import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:survey', '{"status":"never"}')
    localStorage.setItem('lightframes:creator-card', '1')
  })
})

test('AI noise reduction: free limits in the export dialog and the Pro dialog', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout: the sections are stacked')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Loaded 1 image/)

  const card = page.getByRole('region', { name: 'AI noise reduction' })
  await expect(card.getByRole('button', { name: 'Preview' })).toBeEnabled()
  await expect(card.getByText('Free: exports up to 2048 px on the long edge.')).toBeVisible()

  // Showing the card downloads nothing.
  const modelRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('scunet')) modelRequests.push(request.url())
  })

  await page.waitForTimeout(500)
  expect(modelRequests).toEqual([])

  // Export without noise starts the download early, like upscaling does.
  await card.getByRole('button', { name: 'Export without noise' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  const option = dialog.getByRole('group', { name: 'AI noise reduction' })
  await expect(option.getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByRole('slider', { name: 'Strength' })).toBeDisabled()
  await expect(dialog.getByText('Free: exports up to 2048 px on the long edge.')).toBeVisible()

  // The web size is within the free limit.
  await dialog.getByRole('button', { name: /^Web/ }).click()
  await expect(dialog.getByText('Free: exports up to 2048 px on the long edge.')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Unlock Pro' }).first().click()
  const pro = page.getByRole('dialog', { name: 'Lightframes Pro' })
  await expect(pro.getByText('One payment, no subscription.', { exact: false })).toBeVisible()
  await pro.getByLabel('Pro key').fill('LF-PRO-not-a-real-key.abc')
  await pro.getByRole('button', { name: 'Activate' }).click()
  await expect(pro.getByRole('alert')).toHaveText('That key is not valid. Check that you pasted all of it.')
  await pro.locator('.star-nudge__close').click()
  await expect(pro).toHaveCount(0)

  await option.getByRole('button', { name: 'Off' }).click()
  await expect(dialog.getByRole('slider', { name: 'Strength' })).toHaveCount(0)
})

test('AI noise reduction: a tab that died mid-run says so and moves to the CPU', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout: the sections are stacked')
  // What a run leaves behind when the browser kills the tab (Safari on iPhone, out of memory).
  await page.addInitScript(() => {
    if (sessionStorage.getItem('crash-seeded')) return
    sessionStorage.setItem('crash-seeded', '1')
    localStorage.setItem(
      'lightframes:denoise-running',
      JSON.stringify({ backend: 'webgpu', tile: 128, step: 'ejecutando bloque 3 de 16 (128 px)' }),
    )
  })
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()

  const card = page.getByRole('region', { name: 'AI noise reduction' })
  await expect(card.getByRole('alert')).toHaveText(/ran out of memory.*runs on the CPU/)
  expect(await page.evaluate(() => localStorage.getItem('lightframes:denoise-running'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:denoise-backend'))).toBe('wasm')

  // Reported once: the next load is clean.
  await page.reload()
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(card.getByRole('button', { name: 'Preview' })).toBeEnabled()
  await expect(card.getByRole('alert')).toHaveCount(0)
})
