import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePro } from '../hooks/usePro'
import { useWelcomeCaptureOpen, closeWelcomeCapture } from '../hooks/useWelcomePack'
import { coffeeTipPending, installPromptVisible, subscribeCoffeeTip } from '../lib/coffeeTip'
import { activateLicense, hasWelcomePack } from '../lib/pro'
import { installNudgeSnapshot, subscribeInstallNudge } from '../lib/savedWork'
import {
  dismissWelcomeCapture,
  markWelcomeSubscribed,
  subscribeWelcomeCaptureState,
  welcomeCapturePending,
  welcomeCaptureSubscribed,
} from '../lib/welcomeCapture'
import { QuietBoundary } from './QuietBoundary'

function privacyHref(lang: string): string {
  return lang === 'es' ? '/es/privacidad' : '/privacy'
}

function WelcomeCaptureView() {
  const { lang, copy } = useEditorLang()
  const text = copy.welcomeCapture
  const creator = usePro()
  const forced = useWelcomeCaptureOpen()
  const pending = useSyncExternalStore(subscribeWelcomeCaptureState, welcomeCapturePending, () => false)
  const coffee = useSyncExternalStore(subscribeCoffeeTip, coffeeTipPending, () => false)
  const { state } = useInstallPrompt()
  const nudge = useSyncExternalStore(subscribeInstallNudge, installNudgeSnapshot, () => ({ exports: 0 }))
  const surface = state.kind === 'prompt' ? 'chromium' : state.kind === 'manual' && state.platform === 'ios' ? 'ios' : 'none'
  const installShown = installPromptVisible(nudge, { supported: surface !== 'none', standalone: false })
  const subscribed = welcomeCaptureSubscribed()
  const unlocked = hasWelcomePack()
  const blocked = creator || subscribed || coffee || installShown
  const open = (pending || forced) && !blocked && !unlocked

  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [trap, setTrap] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    if ((pending || forced) && (blocked || unlocked)) {
      closeWelcomeCapture()
    }
  }, [pending, forced, blocked, unlocked])

  if (!open && !done) return null

  const close = () => {
    dismissWelcomeCapture()
    closeWelcomeCapture()
    setDone(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!consent) {
      setError(text.needConsent)
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          language: lang,
          consent: true,
          company_website: trap,
        }),
      })
      const data = (await response.json()) as { ok?: boolean; key?: string; error?: string }
      if (!response.ok || !data.ok) {
        setError(data.error === 'rate' ? text.rate : text.failed)
        return
      }
      if (data.key) await activateLicense(data.key)
      markWelcomeSubscribed()
      closeWelcomeCapture()
      setDone(true)
    } catch {
      setError(text.failed)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <section className="quiet-card welcome-capture" aria-label={text.doneTitle}>
        <div className="quiet-card__body">
          <p className="quiet-card__title">{text.doneTitle}</p>
          <p className="quiet-card__meta">{text.doneBody}</p>
        </div>
        <button type="button" className="coffee-tip__close" aria-label={text.close} onClick={close}>
          ×
        </button>
      </section>
    )
  }

  return (
    <section className="quiet-card welcome-capture" aria-label={text.title}>
      <div className="quiet-card__body">
        <p className="quiet-card__title">{text.title}</p>
        <p className="quiet-card__meta">{text.offer}</p>
        <form className="welcome-capture__form" onSubmit={(event) => void submit(event)}>
          <label className="welcome-capture__label">
            {text.email}
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="welcome-capture__trap" aria-hidden="true">
            Company
            <input tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} />
          </label>
          <label className="welcome-capture__consent">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>
              {text.consent}{' '}
              <a href={privacyHref(lang)}>{text.privacy}</a>
            </span>
          </label>
          {error ? <p className="welcome-capture__error">{error}</p> : null}
          <div className="quiet-card__actions">
            <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>
              {text.submit}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={close}>
              {text.dismiss}
            </button>
          </div>
        </form>
      </div>
      <button type="button" className="coffee-tip__close" aria-label={text.close} onClick={close}>
        ×
      </button>
    </section>
  )
}

export function WelcomeCapture() {
  return (
    <QuietBoundary>
      <WelcomeCaptureView />
    </QuietBoundary>
  )
}
