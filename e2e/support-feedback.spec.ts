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
  await page.getByRole('button', { name: '¿Qué echas en falta?' }).filter({ visible: true }).first().click()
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

test('the thank-you after the third export asks one question instead, only once', async ({ page }) => {
  await page.route('**/api/feedback', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }),
  )
  // Two exports on an earlier day: today's export is the third and the modal may open.
  await page.addInitScript(() => {
    if (!localStorage.getItem('lightframes:star-nudge')) {
      localStorage.setItem('lightframes:star-nudge', JSON.stringify({ exports: 2, outcome: 'dismissed', shownOn: '2026-01-01' }))
    }
  })
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Export', exact: true }).click()

  const ask = page.getByRole('dialog', { name: 'One quick question' })
  await expect(ask).toBeVisible()
  await expect(ask).toContainText('What other app do you use besides Lightframes, and what for?')
  await ask.getByLabel('Your answer').fill('Snapseed, for quick phone edits')
  await ask.getByRole('button', { name: 'Send' }).click()
  await expect(ask.getByRole('status')).toHaveText('Thank you! I read every answer.')
  expect(await page.evaluate(() => localStorage.getItem('lightframes:feedback-asked'))).toBe('1')
})
