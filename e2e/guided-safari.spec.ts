import { expect, test } from '@playwright/test'

test('the guided strip mounts when requestIdleCallback is missing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const absent = { configurable: true, get: () => undefined }
    Object.defineProperty(window, 'requestIdleCallback', absent)
    Object.defineProperty(window, 'cancelIdleCallback', absent)
  })

  await page.goto('/editor')
  await page.evaluate(() => {
    if (typeof window.requestIdleCallback === 'function') {
      throw new Error('requestIdleCallback was still callable')
    }
  })
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  const guide = page.getByRole('region', { name: 'Try a look' })
  await expect(guide).toBeVisible()
  await page.getByRole('button', { name: 'Apply the warm film look' }).click()
  await expect(page.getByRole('button', { name: 'Apply the warm film look' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('canvas[aria-label="pagoda.jpg"]')).toBeVisible()
  expect(errors.filter((message) => /idle|requestIdleCallback|cancelIdleCallback/i.test(message))).toEqual([])
})

test('skipping the guided strip stays skipped after reload', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  const guide = page.getByRole('region', { name: 'Try a look' })
  await expect(guide).toBeVisible()
  await guide.getByRole('button', { name: 'Skip, explore editor' }).click()
  await expect(guide).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('lightframes:guided-dismiss'))).toBe('1')

  await page.reload()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('lightframes:guided-dismiss'))).toBe('1')
  // A saved session may offer Continue. Either way, opening the photo must not bring the strip back.
  const card = page.getByRole('region', { name: 'Continue where you left off' })
  const resumed = await card
    .waitFor({ state: 'visible', timeout: 2500 })
    .then(() => true)
    .catch(() => false)
  if (resumed) {
    await card.getByRole('button', { name: 'Continue' }).click()
  } else {
    await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  }
  await expect(page.locator('canvas[aria-label="pagoda.jpg"]')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Try a look' })).toHaveCount(0)
})
