import { expect, test, type Page } from '@playwright/test'

/** The toolbar wordmark. Exact text inside the banner skips the sr-only page title. */
function editorWordmark(page: Page) {
  return page.getByRole('banner').getByText('Lightframes', { exact: true })
}

/** Headings a sighted person can see. The 1px clipped page title does not count. */
async function visibleH1Text(page: Page): Promise<string[]> {
  return page.locator('h1').evaluateAll((nodes) =>
    nodes
      .filter((el) => {
        const box = el.getBoundingClientRect()
        return box.width > 2 && box.height > 2
      })
      .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
  )
}

/** Header Open on desktop. Phones use Open photos while empty, then the photos button. */
async function openFiles(page: Page) {
  const headerOpen = page.getByRole('button', { name: 'Open', exact: true })
  const openPhotos = page.getByRole('button', { name: 'Open photos', exact: true })
  const add = page.getByRole('button', { name: 'Add photos', exact: true })
  const show = page.getByRole('button', { name: 'Show photos' })
  await expect(headerOpen.or(openPhotos).or(add).or(show).first()).toBeVisible()
  if (await headerOpen.isVisible()) {
    await headerOpen.click()
    return
  }
  if (await openPhotos.isVisible()) {
    await openPhotos.click()
    return
  }
  if (await add.isVisible()) {
    await add.click()
    return
  }
  await show.click()
  await add.click()
}

test('editor shell mounts with the expected primary controls', async ({ page }) => {
  await page.goto('/editor')

  await expect(editorWordmark(page)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Lightframes photo editor', exact: true })).toHaveCount(1)
  expect(await visibleH1Text(page)).toEqual(['The open-source photo editor that stays on your device'])
  await expect(page.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Collage' })).toBeVisible()
  const headerOpen = page.getByRole('button', { name: 'Open', exact: true })
  if (test.info().project.name === 'mobile-chromium') {
    // Open photos is the one way in while empty: no header Open, no duplicate photos button.
    await expect(headerOpen).toBeHidden()
    await expect(page.getByRole('button', { name: 'Add photos', exact: true })).toBeHidden()
    await expect(page.getByRole('button', { name: 'Open photos', exact: true })).toBeVisible()
  } else {
    await expect(headerOpen).toBeVisible()
  }
})

test('switches between edit and collage modes', async ({ page }) => {
  await page.goto('/editor')

  await page.getByRole('tab', { name: 'Collage' }).click()
  await expect(page.getByRole('tab', { name: 'Collage' })).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('tab', { name: 'Edit' }).click()
  await expect(page.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true')
})

test('3D mode keeps the editor usable', async ({ page }) => {
  await page.goto('/editor')

  await page.getByRole('tab', { name: '3D' }).click()
  await expect(page.getByRole('tab', { name: '3D' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('region', { name: '3D photo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeVisible()
  await expect(page.getByText('100% private')).toHaveCount(0)

  await page.getByRole('tab', { name: 'Edit' }).click()
  await expect(page.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true')
  expect(await visibleH1Text(page)).toEqual(['The open-source photo editor that stays on your device'])
})

test('3D photo landings link the editor and list five questions', async ({ page }) => {
  await page.goto('/tools/3d-photo-effect')
  await expect(page).toHaveTitle('3D Photo Effect Online Free (Parallax) · Lightframes')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3D photo effect online, free in your browser')
  await expect(page.locator('details')).toHaveCount(5)
  await expect(page.locator('.editor-cta a')).toHaveAttribute('href', '/editor?mode=parallax')
  await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
    'href',
    'https://www.lightframes.si/es/herramientas/efecto-foto-3d',
  )
  await expect(page.getByText('No uploads').first()).toBeVisible()
  await expect(page.getByText('100% private')).toHaveCount(0)

  await page.goto('/tools')
  await expect(page.locator('a[href="/tools/3d-photo-effect"]').first()).toBeVisible()

  await page.goto('/es/herramientas/efecto-foto-3d')
  await expect(page).toHaveTitle('Efecto Foto 3D Online Gratis (Parallax) · Lightframes')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Efecto foto 3D online, gratis en el navegador')
  await expect(page.locator('details')).toHaveCount(5)
  await expect(page.locator('.editor-cta a')).toHaveAttribute('href', '/es/editor?mode=parallax')
  await expect(page.getByText('Sin subir nada').first()).toBeVisible()

  await page.goto('/es/herramientas')
  await expect(page.locator('a[href="/es/herramientas/efecto-foto-3d"]').first()).toBeVisible()
})

async function openCollageSettings(page: import('@playwright/test').Page) {
  await page.getByRole('tab', { name: 'Collage' }).click()
  // English on /editor, Spanish on /es/editor.
  const settings = page.getByRole('button', { name: /^(Collage settings|Ajustes del collage)$/ })
  if ((await settings.count()) > 0 && (await settings.isVisible())) await settings.click()
}

test('collage export labels follow the route language', async ({ page }) => {
  await page.goto('/editor')
  await openCollageSettings(page)
  await expect(page.getByRole('button', { name: 'Export collage' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Export size' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exportar collage' })).toHaveCount(0)

  await page.goto('/es/editor')
  await openCollageSettings(page)
  await expect(page.getByRole('button', { name: 'Exportar collage' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Tamaño de exportación' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export collage', exact: true })).toHaveCount(0)
})

test('editor fits a mobile viewport without horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/editor')

  await expect(editorWordmark(page)).toBeVisible()
  expect(await visibleH1Text(page)).toEqual(['The open-source photo editor that stays on your device'])
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1)
})

async function prepareFilePicker(page: import('@playwright/test').Page, includeValidImage: boolean) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: async () => {
        const files = (window as Window & { __lightframesFiles?: File[] }).__lightframesFiles ?? []
        return files.map((file) => ({ getFile: async () => file }))
      },
    })
  })

  await page.goto('/editor')
  await page.evaluate(async (withValidImage) => {
    const files: File[] = []
    if (withValidImage) {
      const response = await fetch('/samples/pagoda.jpg')
      if (!response.ok) throw new Error('Could not load the JPEG fixture')
      files.push(new File([await response.blob()], 'valid-photo.jpg', { type: 'image/jpeg' }))
    }
    files.push(new File(['not an image'], 'corrupt-photo.jpg', { type: 'image/jpeg' }))
    ;(window as Window & { __lightframesFiles?: File[] }).__lightframesFiles = files
  }, includeValidImage)
}

test('keeps valid images when another image in the same import batch is corrupt', async ({ page }) => {
  await prepareFilePicker(page, true)

  await openFiles(page)

  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image; 1 failed')
  await expect(page.locator('.toast__message')).toHaveText(
    "Loaded 1 photo. 1 file couldn't be read and was skipped.",
  )

  // On phones the filmstrip lives inside the Photos tray, which is closed by default.
  if ((await page.evaluate(() => window.innerWidth)) <= 767) {
    await page.getByRole('button', { name: 'Show photos' }).click()
  }
  await expect(page.locator('.filmstrip__count')).toHaveText('1/1')
})

const FREE_PACK_LOOKS = [
  'Coastal Mist',
  'Golden Hour Glow',
  'Ink Stone',
  'Sage Garden',
  'Rose Fade',
  'Midnight City',
  'Ember Portrait',
  'Silver Rain',
]

async function openPresets(page: Page) {
  const tab = page.getByRole('tab', { name: 'Presets', exact: true })
  if (await tab.isVisible()) {
    await tab.click()
    return
  }
  await page.getByRole('button', { name: 'Editing tools' }).click()
  await page.getByRole('button', { name: 'Presets', exact: true }).click()
}

/** Phones show one section of a tool at a time: its tabs sit in the sheet's head. Larger screens stack them. */
async function openSection(page: Page, name: string) {
  if (test.info().project.name !== 'mobile-chromium') return
  const tab = page.getByRole('tab', { name, exact: true })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
}

test('loads one sample photo from an empty-state thumbnail', async ({ page }) => {
  await page.goto('/editor')

  await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try sample photos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Watch demo' })).toBeVisible()
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()

  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await expect(page.locator('canvas[aria-label="pagoda.jpg"]')).toBeVisible()
})

test('a RAW page link asks for RAW files, and the click opens the picker', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as Window & { __pickerCalls?: number }
    w.__pickerCalls = 0
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: async () => {
        w.__pickerCalls = (w.__pickerCalls ?? 0) + 1
        return []
      },
    })
  })
  await page.goto('/editor?intent=raw')

  // Browsers block a file picker without a click, so the link must not try to open one on load.
  const open = page.getByRole('button', { name: 'Open RAW photos', exact: true })
  await expect(open).toBeVisible()
  await expect(page.getByText(/CR3, NEF, ARW, DNG/)).toBeVisible()
  await expect(page).toHaveURL(/\/editor$/)
  const pickerCalls = () => page.evaluate(() => (window as Window & { __pickerCalls?: number }).__pickerCalls)
  expect(await pickerCalls()).toBe(0)
  await open.click()
  await expect.poll(pickerCalls).toBe(1)
})

test('spanish editor localizes the empty state', async ({ page }) => {
  await page.goto('/es/editor')

  const title = 'El editor de fotos open source que se queda en tu dispositivo'
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  expect(await visibleH1Text(page)).toEqual([title])
  await expect(page.getByRole('button', { name: 'Abrir fotos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Probar fotos de ejemplo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver la demo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sin subir archivos' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'The open-source photo editor that stays on your device' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Editar' })).toBeVisible()
  const abrir = page.getByRole('button', { name: 'Abrir', exact: true })
  if (test.info().project.name === 'mobile-chromium') {
    await expect(abrir).toBeHidden()
    await expect(page.getByRole('button', { name: 'Añadir fotos', exact: true })).toBeHidden()
  } else {
    await expect(abrir).toBeVisible()
  }
})

test('lists the eight free pack looks in the presets panel', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')

  await openPresets(page)
  await openSection(page, 'Free')
  const panel = page.getByRole('region', { name: 'Presets' })
  for (const name of FREE_PACK_LOOKS) {
    // A phone shows the looks as a strip that scrolls sideways.
    await expect(panel.getByRole('button', { name, exact: true })).toBeAttached()
  }
  await expect(panel.getByRole('button', { name: FREE_PACK_LOOKS[0], exact: true })).toBeVisible()
  // On a phone the Pack tab names the section in place of the heading.
  await expect(panel.getByRole('heading', { name: 'Lightframes Pack', includeHidden: true })).toBeAttached()
  await expect(panel.getByRole('link', { name: 'Download .xmp + .cube' })).toHaveAttribute(
    'href',
    '/downloads/lightframes-free-presets-luts.zip',
  )
  await expect(panel.getByRole('link', { name: 'What’s included' })).toHaveAttribute('href', '/free-presets-luts')
})

test('spanish presets panel names the free pack in Spanish', async ({ page }) => {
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

  await openSection(page, 'Gratis')
  const panel = page.getByRole('region', { name: 'Preajustes' })
  await expect(panel.getByRole('heading', { name: 'Pack Lightframes', includeHidden: true })).toBeAttached()
  await expect(panel.getByRole('button', { name: 'Bruma costera', exact: true })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Descargar .xmp + .cube' })).toHaveAttribute(
    'href',
    '/downloads/lightframes-free-presets-luts.zip',
  )
  await expect(panel.getByRole('link', { name: 'Qué incluye' })).toHaveAttribute('href', '/es/presets-luts-gratis')
})

test('revokes the object URL when a corrupt image fails to decode', async ({ page }) => {
  await page.addInitScript(() => {
    const created: string[] = []
    const revoked: string[] = []
    const originalCreate = URL.createObjectURL.bind(URL)
    const originalRevoke = URL.revokeObjectURL.bind(URL)

    URL.createObjectURL = (blob) => {
      const url = originalCreate(blob)
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      revoked.push(url)
      originalRevoke(url)
    }

    ;(window as Window & {
      __lightframesObjectUrls?: { created: string[]; revoked: string[] }
    }).__lightframesObjectUrls = { created, revoked }
  })

  await prepareFilePicker(page, false)
  await openFiles(page)

  await expect(page.locator('.toolbar__status')).toHaveText('Could not open 1 image')
  const urls = await page.evaluate(() =>
    (window as Window & {
      __lightframesObjectUrls?: { created: string[]; revoked: string[] }
    }).__lightframesObjectUrls,
  )
  expect(urls?.created).toHaveLength(1)
  expect(urls?.revoked).toEqual(urls?.created)
  await expect(page.locator('.filmstrip__count')).toHaveCount(0)
})

test('reports a batch with no importable images without creating a photo', async ({ page }) => {
  await prepareFilePicker(page, false)

  await openFiles(page)

  await expect(page.locator('.toolbar__status')).toHaveText('Could not open 1 image')
  await expect(page.locator('.filmstrip__count')).toHaveCount(0)
})

test('removes one photo from the workspace and keeps the rest', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Try sample photos' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/^Loaded \d+ images$/)

  // On phones the filmstrip lives inside the Photos tray, which is closed by default.
  if ((await page.evaluate(() => window.innerWidth)) <= 767) {
    await page.getByRole('button', { name: 'Show photos' }).click()
  }
  const count = page.locator('.filmstrip__count')
  const total = Number((await count.textContent())!.split('/')[1])
  expect(total).toBeGreaterThan(1)

  // The active photo always shows its remove button, on touch screens too.
  const remove = page.locator('.filmstrip__item--active + .filmstrip__remove')
  await expect(remove).toBeVisible()
  await remove.click()
  await page.getByRole('button', { name: 'Remove 1 photo', exact: true }).click()

  await expect(page.locator('.toolbar__status')).toHaveText('Removed 1 photo')
  await expect(count).toHaveText(`${total - 1}/${total - 1}`)
  await expect(page.locator('.filmstrip__item--active')).toHaveCount(1)
})

async function openGeometry(page: Page) {
  const tab = page.getByRole('tab', { name: 'Lens & perspective', exact: true })
  if (await tab.isVisible()) {
    await tab.click()
    return
  }
  await page.getByRole('button', { name: 'Editing tools' }).click()
  await page.getByRole('button', { name: 'Lens & perspective', exact: true }).click()
}

test('mobile export stays on screen and crop is reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')

  const exportBtn = page.getByRole('banner').getByRole('button', { name: 'Export', exact: true })
  await expect(exportBtn).toBeVisible()
  const box = await exportBtn.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(391)
  expect(box!.height).toBeGreaterThanOrEqual(44)

  await exportBtn.click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  const action = dialog.getByRole('button', { name: 'Export', exact: true })
  // The sheet slides up. Measure it after that, or the action is still below the fold.
  await expect.poll(async () => {
    const actionBox = await action.boundingBox()
    return actionBox ? actionBox.y : -1
  }).toBeGreaterThanOrEqual(0)
  await expect.poll(async () => {
    const actionBox = await action.boundingBox()
    return actionBox ? actionBox.y + actionBox.height : 9999
  }).toBeLessThanOrEqual(845)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  await dialog.getByRole('button', { name: 'Close' }).last().click()
  await expect(dialog).toHaveCount(0)

  await page.getByRole('button', { name: 'Editing tools' }).click()
  await expect(page.getByRole('button', { name: 'Crop', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  // Crop lives in the tools list only; no pill floats over the photo.
  await page.getByRole('button', { name: 'Skip, explore editor' }).click()
  await expect(page.getByRole('button', { name: 'Crop', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Editing tools' }).click()
  await page.getByRole('button', { name: 'Crop', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Crop and rotate' })).toBeVisible()

  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/es/editor')
  await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('1 imagen cargada')
  const exportar = page.getByRole('banner').getByRole('button', { name: 'Exportar', exact: true })
  await expect(exportar).toBeVisible()
  const esBox = await exportar.boundingBox()
  expect(esBox!.x + esBox!.width).toBeLessThanOrEqual(376)
  expect(esBox!.height).toBeGreaterThanOrEqual(44)
})

test('after a phone export, the Creator line is a row under the toolbar', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'phone toolbar layout')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  // The one-time saved line waits for the guided strip, so the photo is not buried on first load.
  await expect(page.getByRole('button', { name: 'Skip, explore editor' })).toBeVisible()
  await expect(page.locator('.saved-notice')).toHaveCount(0)

  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('button', { name: 'Not now' }).click()

  const hint = page.locator('.creator-hint')
  await expect(hint).toBeVisible()
  const exportBox = await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).boundingBox()
  const hintBox = await hint.boundingBox()
  const viewport = page.viewportSize()!
  // Before: squeezed into a narrow column beside Export, stretching the toolbar to ~150px.
  expect(hintBox!.y).toBeGreaterThanOrEqual(exportBox!.y + exportBox!.height - 1)
  expect(hintBox!.width).toBeGreaterThan(viewport.width * 0.8)
})

test('dropped xmp and cube files import while the photo still opens', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: async () => {
        const files = (window as Window & { __lightframesFiles?: File[] }).__lightframesFiles ?? []
        return files.map((file) => ({ getFile: async () => file }))
      },
    })
  })
  await page.goto('/editor')
  await page.evaluate(async () => {
    const response = await fetch('/samples/pagoda.jpg')
    if (!response.ok) throw new Error('Could not load the JPEG fixture')
    const xmp = `<x:xmpmeta xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"><rdf:Description crs:Name="Warm Drop" crs:Exposure2012="0.4"/></x:xmpmeta>`
    const cube = ['TITLE "Film Drop"', 'LUT_3D_SIZE 2', '0 0 0', '1 0 0', '0 1 0', '1 1 0', '0 0 1', '1 0 1', '0 1 1', '1 1 1'].join('\n')
    ;(window as Window & { __lightframesFiles?: File[] }).__lightframesFiles = [
      new File([await response.blob()], 'valid-photo.jpg', { type: 'image/jpeg' }),
      new File([xmp], 'Warm Drop.xmp', { type: 'application/octet-stream' }),
      new File([cube], 'Film Drop.cube', { type: 'application/octet-stream' }),
      new File(['notes'], 'sidecar.txt', { type: 'text/plain' }),
    ]
  })
  await openFiles(page)
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await expect(page.locator('.toast__message')).toHaveText('Imported 1 preset and 1 LUT.')
  await expect(page.getByText("That file type isn't supported")).toHaveCount(0)
  await expect(page.locator('canvas[aria-label="valid-photo.jpg"]')).toBeVisible()
})

test('geometry panel corrects the lens and levels the photo with Upright', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Twelve Apostles' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await openGeometry(page)

  const canvas = page.locator('canvas[aria-label="twelve-apostles.jpg"]')
  const before = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL())

  // Type a distortion value: the photo re-renders.
  const distortion = page.locator('.cslider', { has: page.locator('.cslider__label', { hasText: /^Distortion$/ }) })
  await distortion.locator('.cslider__value').click()
  await distortion.locator('.cslider__input').fill('40')
  await distortion.locator('.cslider__input').press('Enter')
  await expect
    .poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL()), { timeout: 10_000 })
    .not.toBe(before)

  // Level finds the horizon and turns on.
  await openSection(page, 'Upright')
  const level = page.getByRole('group', { name: 'Upright' }).getByRole('button', { name: 'Level', exact: true })
  await level.click()
  await expect(level).toHaveAttribute('aria-pressed', 'true', { timeout: 10_000 })
})

test('phone tools split into tabs that fit the sheet, and reopen on the last tab', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'phone tool sheet')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')

  const openTool = async (name: string) => {
    await page.getByRole('button', { name: 'Editing tools' }).click()
    await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name, exact: true }).click()
  }
  const slider = (label: string) =>
    page.locator('.cslider', { has: page.locator('.cslider__label', { hasText: new RegExp(`^${label}$`) }) })

  await openTool('Adjust')
  const tabs = page.getByRole('tablist', { name: 'Sections' })
  await expect(tabs.getByRole('tab')).toHaveText(['Light', 'Color', 'Presence', 'Detail'])
  await expect(tabs.getByRole('tab', { name: 'Light' })).toHaveAttribute('aria-selected', 'true')

  // All six Light sliders are inside the sheet without scrolling it.
  const scroll = page.locator('.sidebar__scroll')
  const box = await scroll.boundingBox()
  const blacks = await slider('Blacks').boundingBox()
  expect(box && blacks && blacks.y + blacks.height <= box.y + box.height + 1).toBe(true)
  await expect(slider('Dehaze')).toHaveCount(0)

  // An edited section is marked on its tab.
  await tabs.getByRole('tab', { name: 'Presence' }).click()
  await expect(slider('Exposure')).toHaveCount(0)
  await slider('Clarity').locator('.cslider__value').click()
  await slider('Clarity').locator('.cslider__input').fill('20')
  await slider('Clarity').locator('.cslider__input').press('Enter')
  await expect(tabs.getByRole('tab', { name: 'Presence' }).locator('.sheet-tabs__dot')).toHaveCount(1)
  await expect(tabs.getByRole('tab', { name: 'Light' }).locator('.sheet-tabs__dot')).toHaveCount(0)

  // Another tool, then back: Adjust reopens on Presence.
  await openTool('Effects')
  await expect(tabs.getByRole('tab')).toHaveText(['Vignette', 'Grain'])
  await openTool('Adjust')
  await expect(tabs.getByRole('tab', { name: 'Presence' })).toHaveAttribute('aria-selected', 'true')
  await expect(slider('Clarity')).toBeVisible()

  // A tool with no sections keeps its name in the head.
  await openTool('Liquify')
  await expect(tabs).toHaveCount(0)
  await expect(page.locator('.sheet-head__name')).toHaveText('Liquify')
})

test('larger screens keep every section of a tool stacked, with no section tabs', async ({ page }) => {
  test.skip(test.info().project.name === 'mobile-chromium', 'desktop sidebar')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  const panel = page.getByRole('region', { name: 'Adjustments' })
  await expect(panel.locator('.cslider__label', { hasText: /^Exposure$/ })).toBeVisible()
  await expect(panel.locator('.cslider__label', { hasText: /^Dehaze$/ })).toBeAttached()
  await expect(page.getByRole('tablist', { name: 'Sections' })).toHaveCount(0)
})

test('phone Masks keeps the masks in one row and the picked mask in tabs', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'phone tool sheet')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  const skip = page.getByRole('button', { name: 'Skip, explore editor' })
  if (await skip.isVisible()) await skip.click()
  await page.getByRole('button', { name: 'Editing tools' }).click()
  await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name: 'Masks', exact: true }).click()

  const masks = page.getByRole('group', { name: 'Masks' })
  const tabs = page.getByRole('tablist', { name: 'Sections' })
  await page.getByRole('button', { name: '+ Radial' }).click()
  await expect(masks.getByRole('button', { name: 'Radial 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(tabs.getByRole('tab')).toHaveText(['Adjust', 'Range'])

  // A brush mask leads with its brush; its settings sit in their own tab.
  await page.getByRole('button', { name: '+ Brush' }).click()
  await expect(masks.getByRole('button', { name: 'Brush 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(tabs.getByRole('tab')).toHaveText(['Brush', 'Adjust', 'Range'])
  await expect(page.getByRole('group', { name: 'Brush mode' })).toBeVisible()
  await tabs.getByRole('tab', { name: 'Adjust' }).click()
  await expect(page.locator('.cslider__label', { hasText: /^Exposure$/ })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Brush mode' })).toHaveCount(0)

  // Picking the other chip swaps the card; only one mask is open at a time.
  await masks.getByRole('button', { name: 'Radial 1' }).click()
  await expect(tabs.getByRole('tab')).toHaveText(['Adjust', 'Range'])
  await expect(page.locator('.mask-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Delete Radial 1' }).click()
  await expect(masks.getByRole('button')).toHaveText(['Brush 1'])
})

test('every tool resets to where the photo started, and only that tool', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  const phone = test.info().project.name === 'mobile-chromium'
  if (phone) await page.getByRole('button', { name: 'Skip, explore editor' }).click()
  const openTool = async (name: string) => {
    if (!phone) {
      await page.getByRole('tab', { name, exact: true }).click()
      return
    }
    await page.getByRole('button', { name: 'Editing tools' }).click()
    await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name, exact: true }).click()
  }
  const slider = (label: string) =>
    page.locator('.cslider', { has: page.locator('.cslider__label', { hasText: new RegExp(`^${label}$`) }) })
  const setSlider = async (label: string, value: string) => {
    await slider(label).locator('.cslider__value').click()
    await slider(label).locator('.cslider__input').fill(value)
    await slider(label).locator('.cslider__input').press('Enter')
  }

  for (const name of ['Adjust', 'Color', 'Effects', 'Tone curve', 'Crop', 'Lens & perspective', 'Retouch & AI', 'Liquify', 'Masks', 'Presets']) {
    await openTool(name)
    await expect(page.getByRole('button', { name: `Reset ${name}`, exact: true })).toBeDisabled()
  }

  // Sharpening sits in Adjust > Detail, so Adjust's reset clears it with the exposure.
  await openTool('Adjust')
  await setSlider('Exposure', '1')
  if (phone) await page.getByRole('tab', { name: 'Detail' }).click()
  await setSlider('Sharpening', '30')
  await openTool('Effects')
  await setSlider('Midpoint', '20')
  const reset = page.getByRole('button', { name: 'Reset Effects', exact: true })
  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(slider('Midpoint').locator('.cslider__value')).toHaveText('50')
  await expect(reset).toBeDisabled()

  // Adjust kept its exposure and sharpening.
  await openTool('Adjust')
  if (phone) await page.getByRole('tab', { name: 'Detail' }).click()
  await expect(slider('Sharpening').locator('.cslider__value')).toHaveText('30')
  if (phone) await page.getByRole('tab', { name: 'Light' }).click()
  await expect(slider('Exposure').locator('.cslider__value')).toHaveText('+1.00')
  await page.getByRole('button', { name: 'Reset Adjust', exact: true }).click()
  await expect(slider('Exposure').locator('.cslider__value')).toHaveText('0.00')
  if (phone) await page.getByRole('tab', { name: 'Detail' }).click()
  await expect(slider('Sharpening').locator('.cslider__value')).toHaveText('0')
})

test('the phone photo tray shows Add and every photo as the same square tile', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'phone photo tray')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Try sample photos' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText(/^Loaded \d+ images$/)
  await page.getByRole('button', { name: 'Show photos' }).click()
  // Measure once the tray has finished unfolding (it scales up from the button).
  await page.locator('.phone-dock__tray').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const add = await page.locator('.phone-dock__tray .filmstrip__add').boundingBox()
  const items = await page.locator('.phone-dock__tray .filmstrip__item').evaluateAll((nodes) =>
    nodes.map((n) => n.getBoundingClientRect()).map((r) => ({ w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y) })),
  )
  expect(items.length).toBeGreaterThan(1)
  for (const item of items) {
    expect(item).toEqual({ w: Math.round(add!.width), h: Math.round(add!.height), y: Math.round(add!.y) })
  }
  expect(Math.round(add!.width)).toBe(Math.round(add!.height))
  // No floating Crop pill over the photo.
  await page.getByRole('button', { name: 'Hide photos' }).click()
  await expect(page.getByRole('button', { name: 'Crop', exact: true })).toHaveCount(0)
})
