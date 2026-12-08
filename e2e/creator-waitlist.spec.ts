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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('24 looks for your photos and videos. Pay once.')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('No uploads')
  expect(article).not.toContain('100% private')
  await expect(page.locator('.creator-offer__price strong')).toHaveText('19 €')
  await page.getByRole('link', { name: 'Reserve the 19 € price' }).click()
  await expect(page).toHaveURL(/#reserve$/)

  const submit = page.getByRole('button', { name: 'Reserve my price' })
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.')

  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example.com')
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Please agree to the privacy policy to reserve.')

  await page.getByRole('checkbox', { name: /Privacy policy/ }).check()
  const posted = page.waitForRequest('**/api/waitlist')
  await submit.click()
  const request = await posted
  expect(request.postDataJSON()).toEqual({
    email: 'ada@example.com',
    plan: 'pack',
    consent: true,
    language: 'en',
    company_website: '',
  })
  await expect(page.getByRole('status')).toHaveText(/Your 19 € price is reserved/)
  await expect(submit).toBeHidden()

  await page.goto('/creator')
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('fail@example.com')
  await page.getByRole('checkbox', { name: /Privacy policy/ }).check()
  await page.getByRole('button', { name: 'Reserve my price' }).click()
  await expect(page.getByRole('alert')).toHaveText("Reservations aren't available right now. Please try again later.")

  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('down@example.com')
  await page.getByRole('button', { name: 'Reserve my price' }).click()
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('24 looks para tus fotos y vídeos. Pagas una vez.')
  const article = await page.locator('article').innerText()
  expect(article).not.toContain('—')
  expect(article).toContain('Sin subir nada')

  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('ada@example.com')
  await page.getByRole('checkbox', { name: /Política de privacidad/ }).check()
  const posted = page.waitForRequest('**/api/waitlist')
  await page.getByRole('button', { name: 'Reservar mi precio' }).click()
  expect((await posted).postDataJSON()).toMatchObject({ plan: 'pack', language: 'es', email: 'ada@example.com' })
  await expect(page.getByRole('status')).toHaveText(/Tu precio de 19 € está reservado/)
})

test('the footer links to the waitlist without replacing other project links', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'Creator Pack' })).toHaveAttribute(
    'href',
    '/creator?source=footer',
  )
  await expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
  await page.goto('/es')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Creator Pack' })).toHaveAttribute(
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
  await expect(hint.getByRole('link')).toContainText('Reserve the 19 € price')
  await hint.getByRole('button', { name: 'Dismiss' }).click()
  await expect(hint).toHaveCount(0)

  await page.getByRole('banner').getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export options' }).getByRole('button', { name: 'Export', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.creator-hint')).toHaveCount(0)
})
