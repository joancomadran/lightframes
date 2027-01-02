import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:survey', '{"status":"never"}')
  })
})

test('AI noise reduction: free limits in the export dialog and the Creator dialog', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout: the sections are stacked')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Loaded 1 image/)

  // Noise reduction lives in Retouch & AI, beside the upscale card.
  await page.getByRole('tab', { name: 'Retouch & AI', exact: true }).click()
  const card = page.getByRole('region', { name: 'AI noise reduction' })
  await expect(card.getByRole('button', { name: 'Apply' })).toBeEnabled()
  // Every explanation is in the "i" tooltip; the card itself shows no hint text.
  await expect(card.locator('.info-tip__body')).not.toContainText('2048 px')
  await expect(card.locator('.field-hint')).toHaveCount(0)

  // Showing the card downloads nothing.
  const modelRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('scunet')) modelRequests.push(request.url())
  })

  await page.waitForTimeout(500)
  expect(modelRequests).toEqual([])

  // Without a key, Export without noise opens Creator instead of the export dialog.
  await card.getByRole('button', { name: 'Export without noise' }).click()
  const pro = page.getByRole('dialog', { name: /Lightframes Creator/ })
  await expect(pro.getByText('Export with full-size noise reduction')).toBeVisible()
  await expect(pro.getByText('29 €, one-time payment')).toBeVisible()
  await expect(pro.getByText('The free editor still lets you try noise reduction on the photo.')).toHaveCount(0)
  await pro.getByRole('button', { name: 'I already have a key' }).click()
  await pro.getByLabel('Creator key').fill('LF-CREATOR-not-a-real-key.abc')
  await pro.getByRole('button', { name: 'Activate' }).click()
  await expect(pro.getByRole('alert')).toHaveText('That key is not valid. Check that you pasted all of it.')
  await pro.locator('.creator-offer__close').click()
  await expect(pro).toHaveCount(0)

  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  const option = dialog.getByRole('group', { name: 'AI noise reduction' })
  // Without a key, noise reduction stays off and the strength slider stays hidden.
  await expect(option.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByRole('slider', { name: 'Strength' })).toHaveCount(0)
  const strip = dialog.locator('.creator-strip')
  await expect(strip).toHaveCount(1)
  await expect(strip).toContainText('4× upscale, AI on batches and full-size noise reduction')
  await expect(dialog).not.toContainText('2048 px on the long edge')
  await expect(dialog.locator('.field-hint')).toHaveCount(0)

  await option.getByRole('button', { name: 'On, Creator' }).click()
  await expect(page.getByRole('dialog', { name: /Lightframes Creator/ })).toBeVisible()
  await page.getByRole('dialog', { name: /Lightframes Creator/ }).locator('.creator-offer__close').click()
  await expect(option.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true')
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

  // Noise reduction lives in Retouch & AI, beside the upscale card.
  await page.getByRole('tab', { name: 'Retouch & AI', exact: true }).click()
  const card = page.getByRole('region', { name: 'AI noise reduction' })
  await expect(card.getByRole('alert')).toHaveText(/ran out of memory.*runs on the CPU/)
  expect(await page.evaluate(() => localStorage.getItem('lightframes:denoise-running'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:denoise-backend'))).toBe('wasm')

  // Reported once: the next load is clean.
  await page.reload()
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await page.getByRole('tab', { name: 'Retouch & AI', exact: true }).click()
  await expect(card.getByRole('button', { name: 'Apply' })).toBeEnabled()
  await expect(card.getByRole('alert')).toHaveCount(0)
})
