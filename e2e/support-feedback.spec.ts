import { expect, test, type Page } from '@playwright/test'

async function visibleAds(page: Page) {
  if (test.info().project.name === 'mobile-chromium') {
    // Phones show the ad at the end of each tool sheet.
    await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
    await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
    await page.getByRole('button', { name: 'Editing tools' }).click()
    await page.getByRole('list', { name: 'Editing tools' }).getByRole('button', { name: 'Adjust', exact: true }).click()
  }
  const slots = page.locator('.pick-slot--affiliate').filter({ visible: true })
  await slots.first().scrollIntoViewIfNeeded()
  await expect(slots.first()).toBeVisible()
  return slots
}

test('the X on every ad offers a coffee, and "I have supported" hides the ads for good', async ({ page }) => {
  await page.goto('/editor')
  const slots = await visibleAds(page)
  const count = await slots.count()
  for (let i = 0; i < count; i += 1) {
    await expect(slots.nth(i).getByRole('button', { name: 'Hide ads by supporting Lightframes' })).toBeVisible()
  }

  await slots.first().getByRole('button', { name: 'Hide ads by supporting Lightframes' }).click()
  const dialog = page.getByRole('dialog', { name: 'Hide the ads' })
  await expect(dialog.getByRole('link', { name: 'Buy me a coffee' })).toHaveAttribute('href', 'https://buymeacoffee.com/devcoma')
  await dialog.getByRole('button', { name: "I've supported, hide ads" }).click()
  await expect(dialog.getByRole('status')).toHaveText('Ads hidden. Thank you for supporting Lightframes!')
  await dialog.getByRole('button', { name: 'Close' }).last().click()
  await expect(page.locator('.pick-slot')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('button', { name: /Open sample photo/ }).first()).toBeVisible()
  await expect(page.locator('.pick-slot')).toHaveCount(0)
})

test('"What\'s missing?" sends the answer and an optional email, never more', async ({ page }) => {
  const posts: unknown[] = []
  await page.route('**/api/feedback', async (route) => {
    posts.push(route.request().postDataJSON())
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  await page.goto('/es/editor')
  if (test.info().project.name === 'mobile-chromium') {
    // Phones reach the link at the end of each tool sheet.
    await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
    await expect(page.locator('.toolbar__status')).toHaveText('1 imagen cargada')
    await page.getByRole('button', { name: 'Herramientas de edición' }).click()
    await page.getByRole('list', { name: 'Herramientas de edición' }).getByRole('button', { name: 'Ajustes', exact: true }).click()
  }
  await page.getByRole('button', { name: /^(¿Qué echas en falta\?|Sugerencias)$/ }).filter({ visible: true }).first().click()
  const dialog = page.getByRole('dialog', { name: '¿Qué echas en falta?' })
  await dialog.getByRole('button', { name: 'Enviar' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Escribe unas palabras')
  expect(posts).toHaveLength(0)

  await dialog.getByLabel('Tu respuesta').fill('Retoque de piel, lo hago en otra app')
  await dialog.getByLabel(/Correo/).fill('ada@example.com')
  await dialog.getByRole('button', { name: 'Enviar' }).click()
  await expect(dialog.getByRole('status')).toHaveText('¡Gracias! Leo todas las respuestas.')
  expect(posts).toHaveLength(1)
  const sent = posts[0] as Record<string, unknown>
  expect(Object.keys(sent).sort()).toEqual(['company_website', 'device', 'email', 'language', 'message', 'source', 'version'])
  expect(sent).toMatchObject({ message: 'Retoque de piel, lo hago en otra app', email: 'ada@example.com', source: 'link', language: 'es' })
})

async function exportSample(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toContainText('Exported')
}

test('after an export, one tap says what Lightframes is for, then "What\'s missing?" carries it', async ({ page }) => {
  const posts: Record<string, unknown>[] = []
  await page.route('**/api/feedback', async (route) => {
    posts.push(route.request().postDataJSON())
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await exportSample(page)

  const ask = page.getByRole('dialog', { name: 'One quick question' })
  await expect(ask).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Enjoying Lightframes?' })).toHaveCount(0)
  await expect(ask).toContainText('What do you use Lightframes for?')
  await expect(ask.getByRole('button')).toContainText([
    'My own photos, as a hobby',
    'Photography work (shoots, clients)',
    'Content for social media or my brand',
    "I'm learning photography",
  ])
  await page.screenshot({ path: test.info().outputPath('survey.png') })
  await ask.getByRole('button', { name: 'Photography work (shoots, clients)' }).click()

  const thanks = page.getByRole('dialog', { name: 'Thank you!' })
  await expect(thanks).toContainText("And what's missing in Lightframes?")
  await thanks.getByLabel('Your answer').fill('Batch watermark')
  await thanks.getByRole('button', { name: 'Send' }).click()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:survey'))).toBe('{"status":"answered","use":"pro"}')

  // Sent: the same card ends with the star and the coffee, and no second modal follows.
  const sent = page.getByRole('dialog', { name: 'Thanks, I read every answer!' })
  await expect(sent.getByRole('link', { name: 'Star on GitHub' })).toBeVisible()
  await expect(sent.getByRole('link', { name: 'Buy me a coffee' })).toHaveAttribute('href', 'https://buymeacoffee.com/devcoma')
  expect(posts).toHaveLength(1)
  expect(posts[0]).toMatchObject({ message: 'Batch watermark', source: 'export', use: 'pro' })
  await expect(page.locator('.creator-hint')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('survey-sent.png') })
  await sent.getByRole('button', { name: 'Not now' }).click()
  await expect(sent).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Enjoying Lightframes?' })).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('lightframes:star-nudge')))
    .toContain('"outcome":"dismissed"')

  // Answered: never again.
  await page.reload()
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await exportSample(page)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('lightframes:star-nudge') ?? '{}').exports)).toBe(2)
  await expect(ask).toHaveCount(0)
})

test('answered but closed without writing, the thank-you follows on its own', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await exportSample(page)
  await page.getByRole('dialog', { name: 'One quick question' }).getByRole('button', { name: 'My own photos, as a hobby' }).click()
  const thanks = page.getByRole('dialog', { name: 'Thank you!' })
  await thanks.getByRole('button', { name: 'Close' }).last().click()
  await expect(thanks).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Enjoying Lightframes?' })).toBeVisible()
})

test('"Not now" waits a week, "Don\'t ask again" ends it, and each asks once per visit', async ({ page }) => {
  await page.goto('/es/editor')
  await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('1 imagen cargada')
  const exportEs = async () => {
    await page.getByRole('banner').getByRole('button', { name: 'Exportar', exact: true }).click()
    await page.getByRole('dialog', { name: 'Opciones de exportación' }).getByRole('button', { name: 'Exportar', exact: true }).click()
    await expect(page.locator('.toolbar__status')).toContainText('Exportado')
  }
  const ask = page.getByRole('dialog', { name: 'Una pregunta rápida' })

  await exportEs()
  await expect(ask).toContainText('¿Para qué usas Lightframes?')
  await ask.getByRole('button', { name: 'Ahora no' }).click()
  await expect(ask).toHaveCount(0)
  // Then the thank-you of the same export.
  const star = page.getByRole('dialog', { name: '¿Te gusta Lightframes?' })
  await expect(star).toBeVisible()
  await star.getByRole('button', { name: 'Ahora no' }).click()
  const later = JSON.parse((await page.evaluate(() => localStorage.getItem('lightframes:survey'))) ?? '{}')
  expect(later.status).toBe('later')
  expect(later.until - Date.now()).toBeGreaterThan(6.9 * 24 * 3600 * 1000)

  // A week later, on a new visit, it asks again; this time for good.
  await page.evaluate(() => localStorage.setItem('lightframes:survey', JSON.stringify({ status: 'later', until: 0 })))
  await page.reload()
  await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
  await exportEs()
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'No volver a preguntar' }).click()
  await expect(ask).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('lightframes:survey'))).toBe('{"status":"never"}')
})
