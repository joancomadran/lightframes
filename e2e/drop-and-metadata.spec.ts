import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { parseSourceExif } from '../src/lib/exifMeta'

/** The "what for" question has its own spec (support-feedback); here an export brings the thank-you. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lightframes:survey', '{"status":"never"}'))
})

test.skip(({ isMobile }) => isMobile, 'Dragging files in from the desktop is a desktop gesture')

async function cameraJpeg(): Promise<number[]> {
  const bytes = await sharp({ create: { width: 120, height: 80, channels: 3, background: '#6a7f8c' } })
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'X100', Orientation: '1' },
      IFD2: { FNumber: '28/10', LensModel: 'Lens 23mm', BodySerialNumber: 'SN123456' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 23/1 0/1' },
    })
    .jpeg()
    .toBuffer()
  return [...bytes]
}

/** Fire dragenter (and drop when asked) on the stage carrying `bytes` as a desktop file. */
async function drag(page: Page, bytes: number[], drop: boolean) {
  await page.evaluate(
    ({ bytes, drop }) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([new Uint8Array(bytes)], 'camera.jpg', { type: 'image/jpeg' }))
      const target = document.querySelector('.stage') ?? document.body
      target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: transfer }))
      target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }))
      if (drop) target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }))
    },
    { bytes, drop },
  )
}

async function exportWith(page: Page, metadataLabel: string, { firstToday = false } = {}) {
  await page.getByRole('button', { name: 'Export', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  await dialog.locator('select').nth(1).selectOption({ label: metadataLabel })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Export', exact: true }).click(),
  ])
  const path = await download.path()
  // The thank-you modal opens on the first export of the day only.
  const thanks = page.getByRole('dialog', { name: 'Enjoying Lightframes?' })
  if (firstToday) {
    await expect(thanks).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await expect(thanks).toHaveCount(0)
  return parseSourceExif(new Uint8Array(await readFile(path)))
}

test('dropping a photo opens it, and the export keeps its camera data', async ({ page }) => {
  const bytes = await cameraJpeg()
  await page.goto('/editor')
  await expect(page.getByText('or drop photos or a folder anywhere on this page')).toBeVisible()

  await drag(page, bytes, false)
  await expect(page.getByText('Drop to open')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('drop-overlay.png') })

  await drag(page, bytes, true)
  await expect(page.getByText('Drop to open')).toBeHidden()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await expect(page.locator('canvas[aria-label="camera.jpg"]')).toBeVisible()

  // Default: camera data without location.
  await page.getByRole('button', { name: 'Export', exact: true }).first().click()
  await expect(page.getByRole('dialog', { name: 'Export options' }).locator('select').nth(1)).toHaveValue('noLocation')
  await page.screenshot({ path: test.info().outputPath('export-dialog.png') })
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Close' }).last().click()

  const noLocation = await exportWith(page, 'Camera data, no location', { firstToday: true })
  expect(noLocation).not.toBeNull()
  const tags = new Map([...noLocation!.ifd0, ...noLocation!.exif].map((e) => [e.tag, Buffer.from(e.value).toString('latin1')]))
  expect(tags.get(0x010f)).toContain('TestCam')
  expect(tags.get(0xa434)).toContain('Lens 23mm')
  expect(tags.has(0xa431)).toBe(false)
  expect(noLocation!.gps).toHaveLength(0)

  const all = await exportWith(page, 'All, with location')
  expect(all!.gps.length).toBeGreaterThan(0)

  const none = await exportWith(page, 'None')
  expect(none).toBeNull()
})
