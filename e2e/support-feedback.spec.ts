import { expect, test, type Page } from '@playwright/test'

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

async function pickSurveyOption(page: Page, dialog: ReturnType<Page['getByRole']>, question: string | RegExp, option: string) {
  await dialog.getByRole('button', { name: question }).click()
  await page.getByRole('listbox').getByRole('option', { name: option, exact: true }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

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
  await expect(thanks.locator('select')).toHaveCount(0)
  await expect(thanks.getByRole('button', { name: 'How did you hear about Lightframes?' })).toBeVisible()
  await expect(thanks.getByRole('button', { name: 'Why did you choose Lightframes?' })).toBeVisible()
  await expect(thanks.getByRole('button', { name: /Would you use cloud AI like Google Nano Banana/ })).toBeVisible()
  await expect(thanks.getByRole('button', { name: /A Pro plan for cloud AI/ })).toBeVisible()
  await pickSurveyOption(page, thanks, 'How did you hear about Lightframes?', 'Google')
  await pickSurveyOption(page, thanks, 'Why did you choose Lightframes?', "Photos aren't uploaded")
  await pickSurveyOption(page, thanks, /Would you use cloud AI like Google Nano Banana/, 'Only if it runs locally')
  await pickSurveyOption(page, thanks, /A Pro plan for cloud AI/, "I wouldn't use it")
  await thanks.getByRole('button', { name: 'Why did you choose Lightframes?' }).click()
  await page.getByRole('option', { name: 'No answer' }).click()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:why'))).toBeNull()
  await expect(thanks.getByRole('button', { name: 'Why did you choose Lightframes?' })).toContainText('Optional')
  await pickSurveyOption(page, thanks, 'Why did you choose Lightframes?', "Photos aren't uploaded")
  expect(await page.evaluate(() => localStorage.getItem('lightframes:why'))).toBe('local')
  expect(await page.evaluate(() => localStorage.getItem('lightframes:cloud-ai'))).toBe('local_only')
  expect(await page.evaluate(() => localStorage.getItem('lightframes:cloud-plan'))).toBe('none')
  await thanks.getByLabel('Your answer').fill('Batch watermark')
  await thanks.getByRole('button', { name: 'Send', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('lightframes:survey'))).toBe('{"status":"answered","use":"pro"}')

  // Sent: the same card ends with the star and the coffee, and no second modal follows.
  const sent = page.getByRole('dialog', { name: 'Thanks, I read every answer!' })
  await expect(sent.getByRole('link', { name: 'Star on GitHub' })).toBeVisible()
  await expect(sent.getByRole('link', { name: 'Buy me a coffee' })).toHaveAttribute('href', 'https://buymeacoffee.com/devcoma')
  expect(posts).toHaveLength(1)
  expect(posts[0]).toMatchObject({
    message: 'Batch watermark',
    source: 'export',
    use: 'pro',
    referral: 'google',
    why: 'local',
    cloudAi: 'local_only',
    cloudPlan: 'none',
  })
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

test('the Spanish thank-you step offers the optional questions', async ({ page }) => {
  await page.goto('/es/editor')
  await page.getByRole('button', { name: 'Abrir la foto de ejemplo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('1 imagen cargada')
  await page.getByRole('banner').getByRole('button', { name: 'Exportar', exact: true }).click()
  await page.getByRole('dialog', { name: 'Opciones de exportación' }).getByRole('button', { name: 'Exportar', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toContainText('Exportado')
  await page.getByRole('dialog', { name: 'Una pregunta rápida' }).getByRole('button', { name: 'Mis fotos, por afición' }).click()
  const thanks = page.getByRole('dialog', { name: '¡Gracias!' })
  await expect(thanks.locator('select')).toHaveCount(0)
  await expect(thanks.getByRole('button', { name: '¿Cómo nos has conocido?' })).toContainText('Opcional')
  await expect(thanks.getByRole('button', { name: '¿Por qué elegiste Lightframes?' })).toBeVisible()
  await expect(thanks.getByRole('button', { name: /¿Usarías IA en la nube como Google Nano Banana/ })).toBeVisible()
  await thanks.getByRole('button', { name: /Un plan Pro de IA en la nube/ }).click()
  await expect(page.getByRole('option', { name: 'Sin respuesta' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Sí, lo pagaría (9,99 €/mes · 100 créditos)' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'No lo usaría' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(thanks).toBeVisible()
  await thanks.getByRole('button', { name: 'Cerrar' }).last().click()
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
  await expect(ask.getByRole('button', { name: '¿Por qué elegiste Lightframes?' })).toHaveCount(0)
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
