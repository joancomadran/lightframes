import { expect, test, type Page } from '@playwright/test'
import { UPDATE_CHECK_MS } from '../src/lib/appUpdate.ts'

test.describe.configure({ timeout: 60_000 })

/**
 * The preview build's id is baked into the editor. version.json is stubbed so the
 * banner appears, Reload runs, and that same remote id must not bring it back.
 */
async function stubVersion(page: Page, version?: string) {
  let remote = 'deploy-2'
  await page.route(/\/version\.json(?:\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify(version ? { id: remote, version } : { id: remote }),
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

  // A later deploy is a new target, so the banner is allowed again. Return checks wait
  // out UPDATE_CHECK_MS, so the clock in the page moves past that gap first.
  versions.set('deploy-3')
  await page.evaluate((gap) => {
    const origin = Date.now()
    Date.now = () => origin + gap
  }, UPDATE_CHECK_MS)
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
  await reloadSettles(page, '/editor', 'New version available', 'Reload')
})

test('la recarga se queda en la versión ofrecida hasta que hay otra', async ({ page }) => {
  await reloadSettles(page, '/es/editor', 'Hay una versión nueva', 'Recargar')
})

test('the banner names both versions, and Reload saves the last edit and reopens the photo', async ({ page }) => {
  await stubVersion(page, '2099.01.01 · abcdef0')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')

  const banner = page.locator('.update-banner')
  const current = banner.locator('.update-banner__from')
  await expect(current).toHaveText(/^\d{4}\.\d{2}\.\d{2}( · [0-9a-f]{7})?$/)
  await expect(banner.locator('.update-banner__to')).toHaveText('2099.01.01 · abcdef0')
  const version = await current.innerText()

  // The editor shows the same version: the sidebar footer, or the More menu on a phone.
  const phone = test.info().project.name === 'mobile-chromium'
  if (phone) {
    // The first-photo guide stands in for the tools button until it is skipped.
    await page.getByRole('button', { name: 'Skip, explore editor' }).click()
    await page.getByRole('button', { name: 'More actions' }).click()
    await expect(page.locator('.menu__version')).toHaveText(`Version ${version}`)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Editing tools' }).click()
    await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name: 'Adjust', exact: true }).click()
  } else {
    await expect(page.locator('.sidebar__version')).toHaveText(`Version ${version}`)
  }

  // An edit, then Reload at once: sooner than the session's own save would run.
  const exposure = page.locator('.cslider', { has: page.locator('.cslider__label', { hasText: /^Exposure$/ }) })
  await exposure.locator('.cslider__value').click()
  await exposure.locator('.cslider__input').fill('1.25')
  await exposure.locator('.cslider__input').press('Enter')
  await banner.getByRole('button', { name: 'Reload', exact: true }).click()

  // The photo reopens by itself, with the edit, and no Continue card in between.
  await expect(page).not.toHaveURL(/lfv=/)
  await expect(page.locator('.toolbar__status')).toHaveText('Restored 1 image')
  await expect(page.locator('canvas[aria-label="pagoda.jpg"]')).toBeVisible()
  await expect(page.locator('.continue-card')).toHaveCount(0)
  if (phone) {
    await page.getByRole('button', { name: 'Editing tools' }).click()
    await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name: 'Adjust', exact: true }).click()
  }
  await expect(exposure.locator('.cslider__value')).toHaveText('+1.25')
  expect(await bannerAppeared(page, 2_000)).toBe(false)
})
