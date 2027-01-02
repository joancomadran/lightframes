import { activateLicense } from '../lib/pro'

/** Marketing-page welcome form. Same API as the editor card. */
export function bindWelcomeSignup(root: ParentNode = document): void {
  const form = root.querySelector('[data-welcome-form]')
  if (!(form instanceof HTMLFormElement) || form.dataset.bound === '1') return
  form.dataset.bound = '1'
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void submitWelcomeForm(form)
  })
}

async function submitWelcomeForm(form: HTMLFormElement): Promise<void> {
  const emailInput = form.querySelector('[data-welcome-email]')
  const consentInput = form.querySelector('[data-welcome-consent]')
  const trap = form.querySelector('[data-welcome-trap]')
  const error = form.querySelector('[data-welcome-error]')
  const done = form.parentElement?.querySelector('[data-welcome-done]') ?? document.querySelector('[data-welcome-done]')
  if (!(emailInput instanceof HTMLInputElement) || !(consentInput instanceof HTMLInputElement)) return
  const lang = form.getAttribute('data-lang') === 'es' ? 'es' : 'en'
  if (!consentInput.checked) {
    if (error instanceof HTMLElement) {
      error.hidden = false
      error.textContent = form.getAttribute('data-msg-consent') ?? ''
    }
    return
  }
  if (error instanceof HTMLElement) error.hidden = true
  try {
    const response = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        language: lang,
        consent: true,
        company_website: trap instanceof HTMLInputElement ? trap.value : '',
      }),
    })
    const data = (await response.json()) as { ok?: boolean; key?: string }
    if (!response.ok || !data.ok) {
      if (error instanceof HTMLElement) {
        error.hidden = false
        error.textContent = form.getAttribute('data-msg-failed') ?? ''
      }
      return
    }
    if (data.key) await activateLicense(data.key)
    form.hidden = true
    if (done instanceof HTMLElement) done.hidden = false
    try {
      localStorage.setItem('lightframes:welcome-capture', JSON.stringify({ subscribed: true }))
    } catch {
      // The key is already stored.
    }
  } catch {
    if (error instanceof HTMLElement) {
      error.hidden = false
      error.textContent = form.getAttribute('data-msg-failed') ?? ''
    }
  }
}
