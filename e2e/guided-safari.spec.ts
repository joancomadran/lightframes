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
