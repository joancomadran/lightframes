import {
  creatorSource,
  trackCreatorCtaClick,
  trackCreatorReserveSubmit,
  trackCreatorReserveSuccess,
  trackCreatorView,
  type CreatorPlan,
  type CreatorSource,
} from '../lib/analytics'

export function creatorSourceFromLocation(search: string): CreatorSource {
  try {
    if (typeof URLSearchParams !== 'function') return 'direct'
    return creatorSource(new URLSearchParams(search).get('source'))
  } catch {
    return 'direct'
  }
}

function selectedPlan(form: HTMLFormElement): CreatorPlan | null {
  const monthly = form.elements.namedItem('plan')
  if (monthly instanceof RadioNodeList) {
    return monthly.value === 'monthly' || monthly.value === 'yearly' ? monthly.value : null
  }
  if (monthly instanceof HTMLInputElement && monthly.checked) {
    return monthly.value === 'monthly' || monthly.value === 'yearly' ? monthly.value : null
  }
  return null
}

function emailLooksOk(value: string): boolean {
  if (value.length < 3 || value.length > 320 || value.includes(' ')) return false
  const at = value.indexOf('@')
  return at > 0 && value.lastIndexOf('@') === at && value.slice(at + 1).includes('.')
}

function showError(form: HTMLFormElement, code: string): void {
  const slot = form.querySelector('[data-creator-error]')
  const success = form.querySelector('[data-creator-success]')
  if (success instanceof HTMLElement) success.hidden = true
  if (!(slot instanceof HTMLElement)) return
  const message = form.getAttribute(`data-msg-${code}`) || form.getAttribute('data-msg-failed') || ''
  slot.textContent = message
  slot.hidden = false
}

function showSuccess(form: HTMLFormElement): void {
  const slot = form.querySelector('[data-creator-success]')
  const error = form.querySelector('[data-creator-error]')
  const fields = form.querySelector('[data-creator-fields]')
  if (error instanceof HTMLElement) error.hidden = true
  if (fields instanceof HTMLElement) fields.hidden = true
  if (slot instanceof HTMLElement) slot.hidden = false
}

async function send(form: HTMLFormElement): Promise<void> {
  const emailInput = form.elements.namedItem('email')
  const email = emailInput instanceof HTMLInputElement ? emailInput.value.trim() : ''
  const plan = selectedPlan(form)
  const consent = form.elements.namedItem('consent')
  const agreed = consent instanceof HTMLInputElement && consent.checked
  const honey = form.elements.namedItem('company_website')
  const company = honey instanceof HTMLInputElement ? honey.value : ''

  if (!emailLooksOk(email)) {
    showError(form, 'invalid')
    return
  }
  if (!plan) {
    showError(form, 'plan')
    return
  }
  if (!agreed) {
    showError(form, 'consent')
    return
  }
  if (typeof fetch !== 'function') {
    showError(form, 'browser')
    return
  }

  const button = form.querySelector('[data-creator-submit]')
  if (button instanceof HTMLButtonElement) {
    button.disabled = true
    button.setAttribute('aria-busy', 'true')
  }
  trackCreatorReserveSubmit(plan)
  try {
    const response = await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email,
        plan,
        consent: true,
        language: form.getAttribute('data-lang') === 'es' ? 'es' : 'en',
        company_website: company,
      }),
    })
    let payload: { ok?: unknown; error?: unknown } | null = null
    try {
      payload = (await response.json()) as { ok?: unknown; error?: unknown }
    } catch {
      payload = null
    }
    if (response.ok && payload?.ok === true) {
      trackCreatorReserveSuccess()
      showSuccess(form)
      return
    }
    const code = typeof payload?.error === 'string' ? payload.error : 'failed'
    showError(form, code === 'unavailable' || code === 'rate' || code === 'invalid' ? code : 'failed')
  } catch {
    showError(form, 'failed')
  } finally {
    if (button instanceof HTMLButtonElement && form.querySelector('[data-creator-success]') instanceof HTMLElement) {
      const success = form.querySelector('[data-creator-success]')
      const done = success instanceof HTMLElement && !success.hidden
      if (!done) {
        button.disabled = false
        button.removeAttribute('aria-busy')
      }
    }
  }
}

/** Binds the waitlist form. A failure here leaves the static page in place. */
export function initCreatorForm(source: CreatorSource = creatorSourceFromLocation(window.location.search)): void {
  try {
    trackCreatorView(source)
    const form = document.querySelector('[data-creator-form]')
    if (!(form instanceof HTMLFormElement)) return
    let noted = false
    const noteDirectClick = () => {
      if (source !== 'direct' || noted) return
      noted = true
      trackCreatorCtaClick('direct')
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      noteDirectClick()
      void send(form)
    })
  } catch {
    // The landing stays readable if this script hits an API the browser lacks.
  }
}
