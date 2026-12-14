import { expect, test, type Page } from '@playwright/test'

/*
 * The system folder picker cannot be driven headless. The browser's private
 * file system (OPFS) gives real directory handles with the same API, so the
 * picker is replaced with one that hands back an OPFS folder of photos.
 */

const FOLDER = 'Boda Ana'

async function prepareFolder(page: Page) {
  await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(name, { recursive: true }).catch(() => {})
    const dir = await root.getDirectoryHandle(name, { create: true })
    for (const file of ['pagoda.jpg', 'twelve-apostles.jpg']) {
      const blob = await (await fetch(`/samples/${file}`)).blob()
      const handle = await dir.getFileHandle(file, { create: true })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
    }
    ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker =
      async () => (await navigator.storage.getDirectory()).getDirectoryHandle(name)
  }, FOLDER)
}

async function readFolder(page: Page, path: string[]): Promise<string | null> {
  return page.evaluate(
    async ({ name, path }) => {
      try {
        let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(name)
        for (const part of path.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
        return await (await (await dir.getFileHandle(path.at(-1)!)).getFile()).text()
      } catch {
        return null
      }
    },
    { name: FOLDER, path },
  )
}

async function listFolder(page: Page, sub: string): Promise<string[]> {
  return page.evaluate(
    async ({ name, sub }) => {
      const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(name)).getDirectoryHandle(sub)
      const names: string[] = []
      for await (const key of (dir as unknown as { keys: () => AsyncIterable<string> }).keys()) names.push(key)
      return names.sort()
    },
    { name: FOLDER, sub },
  )
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lightframes:survey', '{"status":"never"}')
    localStorage.setItem('lightframes:creator-card', '1')
    // The thank-you modal opens once a day: say it already did today.
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem('lightframes:star-nudge', JSON.stringify({ exports: 1, outcome: 'shown', shownOn: today }))
  })
})

test('a work folder keeps edits next to the photos and takes exports', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Linked folders are a desktop Chrome feature')
  test.setTimeout(120_000)
  await page.goto('/editor')
  await prepareFolder(page)
  // Toasts fade after a few seconds: keep every message that appears.
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { __toasts: string[] }).__toasts = [])
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.toast__message')) if (!seen.includes(el.textContent ?? '')) seen.push(el.textContent ?? '')
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
  })

  await page.getByRole('complementary', { name: 'Filmstrip' }).getByRole('button', { name: 'Folder' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Loaded 2 images/)
  const row = page.locator('.filmstrip__folder')
  await expect(row).toContainText(FOLDER)
  // Nothing edited yet: no file is written into the folder.
  await page.waitForTimeout(1200)
  expect(await readFolder(page, ['lightframes.json'])).toBeNull()

  await page.keyboard.press('3')
  await expect(row).toContainText('Edits saved in the folder')
  await expect.poll(async () => JSON.parse((await readFolder(page, ['lightframes.json'])) ?? '{}')?.photos?.['pagoda.jpg']?.rating).toBe(3)

  // Export straight into Exports/, named from the pattern, never over an existing file.
  for (let round = 0; round < 2; round++) {
    await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Export options' })
    await dialog.getByRole('textbox').first().fill('{folder}_{n}_{stars}')
    await expect(dialog.getByRole('checkbox', { name: `Save in ${FOLDER}/Exports` })).toBeChecked()
    await dialog.getByRole('button', { name: 'Export', exact: true }).click()
    const written = round === 0 ? `${FOLDER}_001_3.jpg` : `${FOLDER}_001_3 (2).jpg`
    await expect(page.locator('.toolbar__status')).toHaveText(`Saved ${written} in ${FOLDER}/Exports`, { timeout: 30_000 })
  }
  expect(await listFolder(page, 'Exports')).toEqual([`${FOLDER}_001_3 (2).jpg`, `${FOLDER}_001_3.jpg`])

  // Opening the folder again, after the workspace is cleared, brings the stars back from the folder.
  await page.getByRole('button', { name: 'Clear workspace', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /Remove/ }).click()
  await expect(row).toHaveCount(0)
  await page.getByRole('complementary', { name: 'Filmstrip' }).getByRole('button', { name: 'Folder' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __toasts: string[] }).__toasts))
    .toContain(`Opened “${FOLDER}”: 2 photos, 1 with saved edits`)
  await page.getByRole('combobox', { name: 'Show photos' }).selectOption('stars-3')
  await expect(page.locator('.filmstrip__thumb')).toHaveCount(1)

  // After a reload, continuing the session keeps the folder linked and saving.
  await page.waitForTimeout(1000)
  await page.reload()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/Restored 2|2 photos/)
  await expect(page.locator('.filmstrip__folder')).toContainText(FOLDER)
  await page.getByRole('combobox', { name: 'Show photos' }).selectOption('all')
  await page.locator('.filmstrip__thumb').nth(1).click()
  await page.keyboard.press('5')
  await expect
    .poll(async () => JSON.parse((await readFolder(page, ['lightframes.json'])) ?? '{}')?.photos?.['twelve-apostles.jpg']?.rating)
    .toBe(5)
})
