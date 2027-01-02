import { creatorSource, trackCreatorCtaClick, trackCreatorView, trackProActivated, type CreatorSource } from '../lib/analytics'
import { listenForCheckoutActivation } from '../lib/checkoutActivate'
import { activatePro, isPro, subscribePro } from '../lib/pro'

const EMBED_SRC = 'https://cdn.jsdelivr.net/npm/@polar-sh/checkout@0.6.2/dist/embed.global.js'

type PolarEmbed = {
  init: () => void
}

declare global {
  interface Window {
    Polar?: { EmbedCheckout?: PolarEmbed }
  }
}

export function creatorSourceFromLocation(search: string): CreatorSource {
  try {
    if (typeof URLSearchParams !== 'function') return 'direct'
    return creatorSource(new URLSearchParams(search).get('source'))
  } catch {
    return 'direct'
  }
}

function checkoutSucceeded(search: string): boolean {
  try {
    return new URLSearchParams(search).get('checkout') === 'success'
  } catch {
    return false
  }
}

function editorHref(lang: string): string {
  return lang === 'es' ? '/es/editor' : '/editor'
}

function setBusy(button: HTMLButtonElement, busy: boolean): void {
  const pending = button.getAttribute('data-label-pending')
  if (busy) {
    button.disabled = true
    button.setAttribute('aria-busy', 'true')
    if (pending) {
      button.setAttribute('data-label-idle', button.textContent ?? '')
      button.textContent = pending
    }
    return
  }
  button.disabled = false
  button.removeAttribute('aria-busy')
  const idle = button.getAttribute('data-label-idle')
  if (idle !== null) {
    button.textContent = idle
    button.removeAttribute('data-label-idle')
  }
}

function show(el: Element | null, visible: boolean): void {
  if (el instanceof HTMLElement) el.hidden = !visible
}

function renderState(root: HTMLElement): void {
  const active = isPro()
  show(root.querySelector('[data-creator-buy]'), !active)
  show(root.querySelector('[data-creator-activate]'), !active)
  show(root.querySelector('[data-creator-active]'), active)
}

/** Load Polar's checkout embed once. Shared by the Creator page and the in-editor offer. */
export function ensurePolarCheckoutEmbed(): Promise<boolean> {
  return loadEmbed()
}

function loadEmbed(): Promise<boolean> {
  if (window.Polar?.EmbedCheckout) {
    window.Polar.EmbedCheckout.init()
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${EMBED_SRC}"]`)
    const script = existing instanceof HTMLScriptElement ? existing : document.createElement('script')
    const done = (ok: boolean) => {
      if (ok) {
        try {
          window.Polar?.EmbedCheckout?.init()
        } catch {
          resolve(false)
          return
        }
      }
      resolve(ok && Boolean(window.Polar?.EmbedCheckout))
    }
    script.addEventListener('load', () => done(true), { once: true })
    script.addEventListener('error', () => done(false), { once: true })
    if (!(existing instanceof HTMLScriptElement)) {
      script.src = EMBED_SRC
      script.defer = true
      script.dataset.autoInit = ''
      document.head.appendChild(script)
    } else if (window.Polar?.EmbedCheckout) {
      done(true)
    }
  })
}

async function onActivate(form: HTMLFormElement): Promise<void> {
  const input = form.querySelector('[data-creator-key]')
  const error = form.querySelector('[data-creator-error]')
  const success = form.querySelector('[data-creator-activated]')
  const button = form.querySelector('[data-creator-activate-submit]')
  if (!(input instanceof HTMLTextAreaElement) || !(button instanceof HTMLButtonElement)) return

  const key = input.value
  if (!key.trim()) {
    input.setAttribute('aria-invalid', 'true')
    if (error instanceof HTMLElement) {
      error.hidden = false
      error.textContent = form.getAttribute('data-msg-invalid') || ''
    }
    input.focus()
    return
  }

  input.removeAttribute('aria-invalid')
  if (error instanceof HTMLElement) error.hidden = true
  setBusy(button, true)
  const ok = await activatePro(key)
  if (!ok) {
    setBusy(button, false)
    input.setAttribute('aria-invalid', 'true')
    if (error instanceof HTMLElement) {
      error.hidden = false
      error.textContent = form.getAttribute('data-msg-invalid') || ''
    }
    input.focus()
    return
  }

  try {
    trackProActivated()
  } catch {
    // Activation still stands if analytics throws.
  }
  if (success instanceof HTMLElement) success.hidden = false
  const lang = form.getAttribute('data-lang') === 'es' ? 'es' : 'en'
  window.setTimeout(() => {
    window.location.assign(editorHref(lang))
  }, 700)
}

function syncCreatorHeader(): void {
  const header = document.querySelector('.site-header')
  if (!(header instanceof HTMLElement)) return
  document.documentElement.style.setProperty('--creator-header', `${Math.round(header.getBoundingClientRect().height)}px`)
}

/** Checkout embed, success return, and key activation on /creator and /es/creator. */
export function initCreatorCheckout(source: CreatorSource = creatorSourceFromLocation(window.location.search)): void {
  try {
    trackCreatorView(source)
    const root = document.querySelector('[data-creator-root]')
    if (!(root instanceof HTMLElement)) return
    syncCreatorHeader()
    window.addEventListener('resize', syncCreatorHeader)

    const success = checkoutSucceeded(window.location.search)
    const banner = root.querySelector('[data-checkout-success]')
    if (success) {
      show(banner, true)
      const activate = root.querySelector('[data-creator-activate]')
      if (activate instanceof HTMLElement) activate.hidden = false
    }

    subscribePro(() => renderState(root))
    renderState(root)
    listenForCheckoutActivation(() => renderState(root))

    const discount = new URLSearchParams(window.location.search).get('discount_code')?.trim() ?? ''
    if (/^[A-Za-z0-9]{3,256}$/.test(discount)) {
      for (const link of root.querySelectorAll('[data-polar-checkout]')) {
        if (!(link instanceof HTMLAnchorElement)) continue
        try {
          const href = new URL(link.href)
          href.searchParams.set('discount_code', discount)
          link.href = href.toString()
        } catch {
          // Keep the original checkout link.
        }
      }
    }

    const keyToggle = root.querySelector('[data-creator-have-key]')
    const activatePanel = root.querySelector('[data-creator-activate]')
    const keyInput = root.querySelector('[data-creator-key]')
    if (keyToggle instanceof HTMLButtonElement && activatePanel instanceof HTMLElement) {
      keyToggle.addEventListener('click', () => {
        activatePanel.hidden = false
        keyToggle.setAttribute('aria-expanded', 'true')
        if (keyInput instanceof HTMLTextAreaElement) keyInput.focus()
        activatePanel.scrollIntoView({ block: 'nearest' })
      })
    }

    if (success && keyInput instanceof HTMLTextAreaElement && !isPro()) {
      keyInput.focus()
    }

    const recoverToggle = root.querySelector('[data-creator-recover-toggle]')
    const recoverForm = root.querySelector('[data-creator-recover-form]')
    const recoverDone = root.querySelector('[data-creator-recover-done]')
    if (recoverToggle instanceof HTMLButtonElement && recoverForm instanceof HTMLFormElement) {
      recoverToggle.addEventListener('click', () => {
        const open = recoverForm.hidden
        recoverForm.hidden = !open
        recoverToggle.setAttribute('aria-expanded', open ? 'true' : 'false')
        const emailField = recoverForm.querySelector('input[type="email"]')
        if (open && emailField instanceof HTMLInputElement) emailField.focus()
      })
      recoverForm.addEventListener('submit', (event) => {
        event.preventDefault()
        const emailInput = recoverForm.querySelector('[data-creator-recover-email]')
        const trap = recoverForm.querySelector('[data-creator-recover-trap]')
        if (!(emailInput instanceof HTMLInputElement)) return
        const email = emailInput.value.trim()
        const error = recoverForm.querySelector('[data-creator-recover-error]')
        const valid = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z0-9.-]+$/i.test(email)
        if (!valid) {
          emailInput.setAttribute('aria-invalid', 'true')
          if (error instanceof HTMLElement) {
            error.hidden = false
            error.textContent = recoverForm.getAttribute('data-msg-invalid') ?? ''
          }
          emailInput.focus()
          return
        }
        emailInput.removeAttribute('aria-invalid')
        if (error instanceof HTMLElement) error.hidden = true
        const lang = recoverForm.getAttribute('data-lang') === 'es' ? 'es' : 'en'
        void fetch('/api/recover-key', {
          method: 'POST',
          headers: { 'content-type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            email,
            language: lang,
            company_website: trap instanceof HTMLInputElement ? trap.value : '',
          }),
        }).then((response) => {
          if (!response.ok) {
            if (error instanceof HTMLElement) {
              error.hidden = false
              error.textContent = recoverForm.getAttribute('data-msg-failed') ?? ''
            }
            return
          }
          recoverForm.hidden = true
          recoverToggle.hidden = true
          if (recoverDone instanceof HTMLElement) recoverDone.hidden = false
        }).catch(() => {
          if (error instanceof HTMLElement) {
            error.hidden = false
            error.textContent = recoverForm.getAttribute('data-msg-failed') ?? ''
          }
        })
      })
    }

    const form = root.querySelector('[data-creator-activate-form]')
    if (form instanceof HTMLFormElement) {
      form.addEventListener('input', () => {
        const error = form.querySelector('[data-creator-error]')
        const input = form.querySelector('[data-creator-key]')
        if (error instanceof HTMLElement) error.hidden = true
        if (input instanceof HTMLTextAreaElement) input.removeAttribute('aria-invalid')
      })
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        void onActivate(form)
      })
    }

    let noted = false
    for (const link of root.querySelectorAll('[data-polar-checkout]')) {
      link.addEventListener('click', () => {
        if (noted) return
        noted = true
        try {
          trackCreatorCtaClick(source)
        } catch {
          // Checkout still opens if analytics throws.
        }
      })
    }

    void loadEmbed().then((ok) => {
      const fallback = root.querySelector('[data-creator-fallback]')
      if (!ok) show(fallback, true)
      for (const control of root.querySelectorAll('[data-creator-buy-button]')) {
        if (control instanceof HTMLAnchorElement && ok) {
          control.removeAttribute('data-checkout-fallback')
        }
      }
    })

    if (success) {
      const heading = root.querySelector('[data-checkout-success] h2')
      if (heading instanceof HTMLElement) {
        // Programmatic focus announces the payment. Keep the ring for keyboard use only.
        heading.dataset.quietFocus = ''
        heading.focus({ preventScroll: true })
        const release = () => {
          delete heading.dataset.quietFocus
        }
        heading.addEventListener('blur', release, { once: true })
        heading.addEventListener('keydown', release, { once: true })
      }
    }
  } catch {
    // The landing stays readable if this script hits an API the browser lacks.
  }
}
