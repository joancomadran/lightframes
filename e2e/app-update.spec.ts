import { expect, test, type Page } from '@playwright/test'

test.describe.configure({ timeout: 60_000 })

/**
 * The preview build's id is baked into the editor. version.json is stubbed so the
 * banner appears, Reload runs, and that same remote id must not bring it back.
 */
async function stubVersion(page: Page) {
  let remote = 'deploy-2'
  await page.route(/\/version\.json(?:\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify({ id: remote }),
    }),
  )
  return {
    set(id: string) {
      remote = id
    },
  }
}

/** Resolves when the banner shows, or after `timeout` if it stays hidden. */
async function bannerAppeared(page: Page, timeout: number) {
  return page
    .locator('.update-banner')
    .waitFor({ state: 'visible', timeout })
    .then(() => true)
    .catch(() => false)
}

async function reloadSettles(page: Page, path: string, message: string, button: string) {
  const versions = await stubVersion(page)
  const busted: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('lfv=')) busted.push(request.url())
  })

  await page.goto(path)
  const banner = page.locator('.update-banner')
  await expect(banner).toContainText(message)
  const versionAfterReload = page.waitForResponse((response) => response.url().includes('/version.json'))
  await banner.getByRole('button', { name: button, exact: true }).click()
  await versionAfterReload

  await expect.poll(() => busted.some((url) => url.includes('lfv=deploy-2'))).toBe(true)
  await expect(page).not.toHaveURL(/lfv=/)
  await expect(page.getByRole('banner').getByText('Lightframes', { exact: true })).toBeVisible()
  expect(await bannerAppeared(page, 2_000)).toBe(false)

  // A later deploy is a new target, so the banner is allowed again. Reload then settles on that one too.
  versions.set('deploy-3')
  const versionAfterFocus = page.waitForResponse((response) => response.url().includes('/version.json'))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await versionAfterFocus
  await expect(page.locator('.update-banner')).toContainText(message)
  const versionAfterSecondReload = page.waitForResponse((response) => response.url().includes('/version.json'))
  await page.locator('.update-banner').getByRole('button', { name: button, exact: true }).click()
  await versionAfterSecondReload
  await expect.poll(() => busted.some((url) => url.includes('lfv=deploy-3'))).toBe(true)
  expect(await bannerAppeared(page, 2_000)).toBe(false)
}

test('reload lands on the offered version and does not ask again until a newer one', async ({ page }) => {
  await reloadSettles(page, '/editor', 'New version available.', 'Reload')
})

test('la recarga se queda en la versión ofrecida hasta que hay otra', async ({ page }) => {
  await reloadSettles(page, '/es/editor', 'Hay una versión nueva.', 'Recargar')
})
