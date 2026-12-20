import { expect, test, type Page } from '@playwright/test'

/** The "what for" question has its own spec (support-feedback); here an export brings the thank-you. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lightframes:survey', '{"status":"never"}'))
})

async function mockWaitlist(page: Page) {
  await page.route('**/api/waitlist', async (route) => {
    const body = route.request().postDataJSON() as { email?: string }
    if (body.email === 'fail@example.com') {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: 'unavailable' }),
      })
      return
    }
    if (body.email === 'down@example.com') {
      await route.abort('failed')
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true }),
    })
  })
}

test('the English waitlist shows validation, success and a friendly error', async ({ page }) => {
  await mockWaitlist(page)
  await page.goto('/creator')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.lightframes.si/creator')
  await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
    'href',
    'https://www.lightframes.si/es/creator',
  )
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    'href',
    'https://www.lightframes.si/creator',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('One payment, one key, every device')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('No uploads')
  expect(article).not.toContain('100% private')
  expect(article).toContain('29 EUR, one payment. No subscription, no account: just a key.')
  expect(article).not.toContain('4.99')
  expect(article).not.toMatch(/sync/i)
  await expect(page.getByRole('heading', { name: /AI noise reduction at full size/ })).toBeVisible()

  await page.getByRole('link', { name: 'Reserve my spot' }).click()
  await expect(page).toHaveURL(/\/creator#reserve$/)

  // Messages follow the order of the form: email, then consent. Focus lands on the field to fix.
  const submit = page.getByRole('button', { name: 'Reserve my spot' })
  await expect(page.getByRole('radio')).toHaveCount(0)
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.')
  const email = page.getByRole('textbox', { name: 'Email', exact: true })
  await expect(email).toBeFocused()
  await expect(email).toHaveAttribute('aria-invalid', 'true')

  await email.fill('ada@example.com')
  await expect(email).not.toHaveAttribute('aria-invalid', 'true')
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Please agree to the privacy policy to join the list.')

  await page.getByRole('checkbox', { name: /Privacy policy/ }).check()
  const posted = page.waitForRequest('**/api/waitlist')
  await submit.click()
  const request = await posted
  expect(request.postDataJSON()).toEqual({
    email: 'ada@example.com',
    plan: 'once',
    consent: true,
    language: 'en',
    company_website: '',
  })
  await expect(page.getByRole('status')).toHaveText(/You're on the list/)
  await expect(submit).toBeHidden()

  await page.goto('/creator')
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('fail@example.com')
  await page.getByRole('checkbox', { name: /Privacy policy/ }).check()
  await page.getByRole('button', { name: 'Reserve my spot' }).click()
  await expect(page.getByRole('alert')).toHaveText("The waitlist isn't available right now. Please try again later.")

  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('down@example.com')
  await page.getByRole('button', { name: 'Reserve my spot' }).click()
  await expect(page.getByRole('alert')).toHaveText("We couldn't save your email. Please try again in a moment.")
})

test('the Spanish page mirrors the form and the hreflang', async ({ page }) => {
  await mockWaitlist(page)
  await page.goto('/es/creator?source=footer')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.lightframes.si/es/creator')
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    'href',
    'https://www.lightframes.si/creator',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Un pago, una clave, todos tus dispositivos')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('Sin subir nada')
  expect(article).toContain('29 EUR, un solo pago. Sin suscripción ni cuenta: solo una clave.')

  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('ada@example.com')
  await page.getByRole('checkbox', { name: /Política de privacidad/ }).check()
  const posted = page.waitForRequest('**/api/waitlist')
  await page.getByRole('button', { name: 'Reservar mi plaza' }).click()
  expect((await posted).postDataJSON()).toMatchObject({ plan: 'once', language: 'es', email: 'ada@example.com' })
  await expect(page.getByRole('status')).toHaveText(/Estás en la lista/)
})

test('the footer links to the waitlist without replacing other project links', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'Creator (in development)' })).toHaveAttribute(
    'href',
    '/creator?source=footer',
  )
  await expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
  await page.goto('/es')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Creator (en desarrollo)' })).toHaveAttribute(
    'href',
    '/es/creator?source=footer',
  )
})

test('a successful export offers a dismissible creator link', async ({ page }) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export options' })
  await dialog.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.locator('.toolbar__status')).toContainText('Exported')
  await page.keyboard.press('Escape')

  const hint = page.locator('.creator-hint')
  await expect(hint.getByRole('link')).toHaveAttribute('href', '/creator?source=export')
  await expect(hint.getByRole('link')).toContainText('Reserve a spot')
  await hint.getByRole('button', { name: 'Dismiss' }).click()
  await expect(hint).toHaveCount(0)

  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Export', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.creator-hint')).toHaveCount(0)
})

test('Creator takes the place of the ads in the filmstrip and the sidebar', async ({ page }) => {
  test.skip(test.info().project.name === 'mobile-chromium', 'phones have no filmstrip column')
  await page.goto('/es/editor')
  const cards = page.getByRole('complementary', { name: 'Lightframes Creator' })
  const filmstrip = page.locator('.filmstrip').getByRole('complementary', { name: 'Lightframes Creator' })
  await expect(filmstrip).toBeVisible()
  await expect(filmstrip.getByRole('link')).toHaveAttribute('href', '/es/creator?source=filmstrip')
  await expect(filmstrip).toContainText('Desbloquea Creator de por vida')
  const sidebar = page.locator('.sidebar').getByRole('complementary', { name: 'Lightframes Creator' })
  await expect(sidebar.getByRole('link')).toHaveAttribute('href', '/es/creator?source=sidebar')
  await expect(sidebar).toContainText('29 EUR')
  await expect(page.getByText('Patrocinado')).toHaveCount(0)
  await expect(page.locator('a[href*="amazon."]')).toHaveCount(0)
  expect(await cards.count()).toBe(2)
  await page.screenshot({ path: test.info().outputPath('editor-creator.png') })
})

test('phones: a floating Creator button on the photo instead of the promo card', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'the floating button is for phones')
  await page.addInitScript(() => localStorage.setItem('lightframes:survey', '{"status":"never"}'))
  await page.goto('/es/editor')
  await page.getByRole('button', { name: /Pagoda/ }).click()
  const fab = page.locator('a.creator-fab')
  await expect(fab).toBeVisible()
  await expect(fab).toHaveAttribute('href', '/es/creator?source=fab')
  await expect(fab).toHaveText(/Creator de por vida/)
  const box = await fab.boundingBox()
  const stage = await page.locator('.phone-dock').boundingBox()
  expect(box && stage && box.x - stage.x < 40 && box.y - stage.y < 40).toBeTruthy()
  // Opening a tool shows no promo card under its sections, and Retouch & AI carries the Creator gradient.
  await page.getByRole('button', { name: 'Herramientas de edición' }).click()
  const tools = page.getByRole('list', { name: 'Herramientas de edición' })
  await expect(tools.locator('.creator-text')).toHaveText('Retoque e IA')
  await tools.getByRole('button', { name: 'Retoque e IA', exact: true }).click()
  await expect(page.locator('.sheet-extras .pick-slot--creator')).toHaveCount(0)
  await expect(fab).toBeVisible()
})

test('on larger screens the start page leaves GitHub, coffee and feedback to the right column', async ({ page }) => {
  test.skip(test.info().project.name === 'mobile-chromium', 'phones keep them in the centre')
  await page.goto('/editor')
  const note = page.locator('.preview__empty-note')
  await expect(note).toBeVisible()
  await expect(note.locator('.github-star, .feedback-pill')).toHaveCount(0)
  await expect(note.getByRole('link', { name: /coffee|Donate/i })).toHaveCount(0)
  const footer = page.locator('.sidebar__github')
  await expect(footer.getByRole('link', { name: 'GitHub' })).toBeVisible()
  await expect(footer.getByRole('link', { name: 'Donate' })).toBeVisible()
  await expect(footer.getByRole('button', { name: 'Feedback' })).toBeVisible()
})

test('the site header links to Creator, and the page lists 4× upscale', async ({ page }) => {
  await page.goto('/es/blog')
  const nav = page.getByRole('navigation', { name: 'Principal' })
  const link = nav.getByRole('link', { name: 'Creator' })
  await expect(link).toHaveAttribute('href', '/es/creator?source=header')
  await link.click()
  await expect(page).toHaveURL(/\/es\/creator(\.html)?\?source=header$/)
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Creator' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('heading', { name: 'Ampliar con IA a 4× (gratis llega a 2×)' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('creator-page.png'), fullPage: true })

  await page.goto('/blog')
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Creator' })).toHaveAttribute(
    'href',
    '/creator?source=header',
  )
})
