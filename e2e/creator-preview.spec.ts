import { expect, test, type Page } from '@playwright/test'

async function openPresets(page: Page) {
  const tab = page.getByRole('tab', { name: 'Presets', exact: true })
  if (await tab.isVisible()) {
    await tab.click()
    return
  }
  await page.getByRole('button', { name: 'Editing tools' }).click()
  await page.getByRole('button', { name: 'Presets', exact: true }).click()
}

async function openExport(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  return page.getByRole('dialog', { name: 'Export options' })
}

test('a Creator Pack look previews on the photo but holds back the export', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')

  await openPresets(page)
  const panel = page.getByRole('region', { name: 'Presets' })
  await expect(panel.getByRole('heading', { name: 'Creator Pack · preview' })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Reserve it for 19 €' })).toHaveAttribute(
    'href',
    '/creator?source=presets',
  )
  await panel.getByRole('button', { name: 'Warm Film', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Applied “Warm Film” to 1')

  // Saving the preview as one's own preset is refused.
  await panel.getByRole('textbox', { name: 'New preset name' }).fill('Mine')
  await panel.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('A Creator Pack preview can’t be saved as your own preset')

  let dialog = await openExport(page)
  await expect(dialog.getByRole('status')).toContainText('Previews can’t be exported yet')
  await expect(dialog.getByRole('link', { name: 'Reserve the pack for 19 €' })).toHaveAttribute(
    'href',
    '/creator?source=export_lock',
  )
  await expect(dialog.getByRole('button', { name: 'Export', exact: true })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Close' }).first().click()

  // A free look replaces the preview, and export works again.
  if (!(await panel.isVisible())) await openPresets(page)
  await panel.getByRole('button', { name: 'Coastal Mist', exact: true }).click()
  dialog = await openExport(page)
  await expect(dialog.getByRole('status')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toContainText('Exported')
})

test('spanish editor names the preview section and its looks in Spanish', async ({ page }) => {
  await page.goto('/es/editor')
  await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('1 imagen cargada')
  const tab = page.getByRole('tab', { name: 'Preajustes', exact: true })
  if (await tab.isVisible()) {
    await tab.click()
  } else {
    await page.getByRole('button', { name: 'Herramientas de edición' }).click()
    await page.getByRole('button', { name: 'Preajustes', exact: true }).click()
  }
  const panel = page.getByRole('region', { name: 'Preajustes' })
  await expect(panel.getByRole('heading', { name: 'Creator Pack · vista previa' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Película cálida', exact: true })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Resérvalo por 19 €' })).toHaveAttribute(
    'href',
    '/es/creator?source=presets',
  )
})
