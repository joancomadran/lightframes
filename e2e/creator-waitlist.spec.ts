import { expect, test, type Page } from '@playwright/test'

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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your creative workflow, everywhere')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('No uploads')
  expect(article).not.toContain('100% private')

  await page.getByRole('link', { name: 'Reserve my spot' }).click()
  await expect(page).toHaveURL(/\/creator#reserve$/)

  // Messages follow the order of the form: plan, email, consent. Focus lands on the field to fix.
  const submit = page.getByRole('button', { name: 'Reserve my spot' })
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Choose monthly or yearly.')
  await expect(page.getByLabel('Monthly, 4.99 EUR')).toBeFocused()

  await page.getByLabel('Yearly, 39 EUR').check()
  await expect(page.getByRole('alert')).toBeHidden()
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
    plan: 'yearly',
    consent: true,
    language: 'en',
    company_website: '',
  })
  await expect(page.getByRole('status')).toHaveText(/You're on the list/)
  await expect(submit).toBeHidden()

  await page.goto('/creator')
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('fail@example.com')
  await page.getByLabel('Monthly, 4.99 EUR').check()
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu flujo creativo, en todos tus dispositivos')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('Sin subir nada')

  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('ada@example.com')
  await page.getByLabel('Mensual, 4,99 EUR').check()
  await page.getByRole('checkbox', { name: /Política de privacidad/ }).check()
  const posted = page.waitForRequest('**/api/waitlist')
  await page.getByRole('button', { name: 'Reservar mi plaza' }).click()
  expect((await posted).postDataJSON()).toMatchObject({ plan: 'monthly', language: 'es', email: 'ada@example.com' })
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

test('every ad has an X that says removing ads needs Creator and opens the Creator page', async ({ page }) => {
  await page.goto('/editor')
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
  const count = await slots.count()
  for (let i = 0; i < count; i += 1) {
    const remove = slots.nth(i).getByRole('link', { name: 'Remove ads with Creator' })
    await expect(remove).toHaveAttribute('href', '/creator?source=ad')
    await expect(remove).toHaveAttribute('target', '_blank')
  }

  const popup = page.waitForEvent('popup')
  await slots.first().getByRole('link', { name: 'Remove ads with Creator' }).click()
  const creator = await popup
  await expect(creator.getByRole('heading', { level: 1 })).toHaveText('Your creative workflow, everywhere')
  await expect(creator.getByRole('heading', { name: 'An ad-free editor' })).toBeVisible()
})
