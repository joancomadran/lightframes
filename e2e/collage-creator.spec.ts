import { expect, test } from '@playwright/test'

test('collage: Creator layouts are marked, and without a key they open the Creator dialog', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lightframes:survey', '{"status":"never"}'))
  await page.goto('/editor')
  await page.getByRole('tab', { name: 'Collage' }).click()
  const settings = page.getByRole('button', { name: 'Collage settings' })
  if ((await settings.count()) > 0 && (await settings.isVisible())) await settings.click()

  await page.getByRole('group', { name: 'Photos per slide' }).getByRole('button', { name: '3', exact: true }).click()
  const layouts = page.getByRole('group', { name: 'Layout' })
  // The free layouts are all still there and free.
  await expect(layouts.getByRole('button', { name: 'Big left', exact: true })).toBeVisible()
  await expect(layouts.locator('.collage-layouts__btn--creator')).toHaveCount(3)

  const golden = layouts.getByRole('button', { name: 'Golden spiral (Creator)' })
  await golden.click()
  const dialog = page.getByRole('dialog', { name: 'Lightframes Creator' })
  await expect(dialog).toBeVisible()
  // The slide keeps its layout.
  await expect(golden).toHaveAttribute('aria-pressed', 'false')
})
