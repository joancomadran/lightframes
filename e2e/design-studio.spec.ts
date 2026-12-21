import { expect, test, type Page } from '@playwright/test'

async function openSamplePhoto(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:survey', '{"status":"never"}')
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: async () => {
        const response = await fetch('/samples/pagoda.jpg')
        const file = new File([await response.blob()], 'pagoda.jpg', { type: 'image/jpeg' })
        return [{ getFile: async () => file }]
      },
    })
  })
  await page.goto('/editor')
  const headerOpen = page.getByRole('button', { name: 'Open', exact: true })
  const openPhotos = page.getByRole('button', { name: 'Open photos', exact: true })
  await expect(headerOpen.or(openPhotos).first()).toBeVisible()
  if (await headerOpen.isVisible()) await headerOpen.click()
  else await openPhotos.click()
  await expect(page.locator('.toolbar__status')).toContainText('1')
}

function storedDesign(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('lightframes:design') ?? 'null'))
}

test('text studio: text, shapes and gradients over a photo, with undo and export', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Desktop pointer and download flow')
  await openSamplePhoto(page)
  await page.getByRole('tab', { name: 'Text' }).click()

  const frame = page.locator('.design-frame')
  await expect(frame).toBeVisible()

  await page.getByRole('button', { name: 'Add a heading' }).click()
  await expect(page.locator('.design-selection')).toBeVisible()
  const text = page.getByRole('textbox', { name: 'Text', exact: true })
  await text.fill('Hola mundo')

  await page.getByRole('tab', { name: 'Elements' }).click()
  await page.getByRole('button', { name: 'Fade at the bottom' }).click()
  await page.getByRole('button', { name: 'Star', exact: true }).click()
  await page.getByRole('tab', { name: 'Layers' }).click()
  await expect(page.locator('.design-layer')).toHaveCount(3)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('.design-layer')).toHaveCount(2)

  // Drag the heading by its middle; it was centred on the page.
  await page.locator('.design-layer__name', { hasText: 'Hola mundo' }).click()
  const box = (await page.locator('.design-selection').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 - 120, { steps: 6 })
  await page.mouse.up()

  await expect
    .poll(async () => {
      const doc = await storedDesign(page)
      return doc?.layers?.find((l: { type: string }) => l.type === 'text')?.text
    })
    .toBe('Hola mundo')
  const doc = await storedDesign(page)
  const heading = doc.layers.find((l: { type: string }) => l.type === 'text')
  expect(heading.font).toBe('Montserrat')
  expect(heading.y).toBeLessThan(doc.height / 2 - 100)
  expect(doc.background.photoId).toBeTruthy()

  await testInfo.attach('stage', { body: await page.locator('.design-stage').screenshot(), contentType: 'image/png' })

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^lightframes-design-\d{4}-\d{2}-\d{2}\.jpg$/)
  await file.saveAs(testInfo.outputPath('design.jpg'))
})
