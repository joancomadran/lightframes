import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { subscribeFilmPackDialogOpen, useFilmPack } from '../hooks/useFilmPack'
import { trackCreatorCtaClick, trackProActivated } from '../lib/analytics'
import { activateLicense } from '../lib/pro'
import { creatorCheckoutUrl } from '../site/creator'
import { ensurePolarCheckoutEmbed } from '../site/creatorCheckout'
import { filmPackCheckoutUrl, rememberFilmCheckoutLang } from '../site/filmPack'
import { RecoverKey } from './RecoverKey'

type FilmPackDialogProps = {
  onUnlocked?: () => void
  onDismissLocked?: () => void
}

/** Film Pack offer: preview stays on the photo, then 9 € for the pack or 29 € for Creator. */
export function FilmPackDialog({ onUnlocked, onDismissLocked }: FilmPackDialogProps) {
  const { copy, lang } = useEditorLang()
  const text = copy.filmPack
  const owned = useFilmPack()
  const titleId = useId()
  const inputId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const keyRef = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'invalid' | 'activated'>('idle')
  const [keyOpen, setKeyOpen] = useState(false)
  const [checkout, setCheckout] = useState<'idle' | 'loading' | 'ready' | 'fallback'>('idle')
  const [checkoutNote, setCheckoutNote] = useState<'pending' | 'activated' | 'emailed' | null>(null)
  const close = useCallback(() => {
    setOpen(false)
    if (!owned) onDismissLocked?.()
  }, [onDismissLocked, owned])

  useEffect(
    () =>
      subscribeFilmPackDialogOpen((open) => {
        setKey('')
        setState(open.checkout === 'activated' ? 'activated' : 'idle')
        setKeyOpen(Boolean(open.keyEntry) || open.checkout === 'emailed')
        setCheckoutNote(open.checkout ?? null)
        setCheckout('loading')
        setOpen(true)
      }),
    [],
  )
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])
  useEffect(() => {
    if (open && keyOpen) keyRef.current?.focus()
  }, [open, keyOpen])
  useEscapeToClose(open, close)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setCheckout('loading')
    void ensurePolarCheckoutEmbed().then((ok) => {
      if (cancelled) return
      setCheckout(ok ? 'ready' : 'fallback')
      if (ok) {
        try {
          window.Polar?.EmbedCheckout?.init()
        } catch {
          setCheckout('fallback')
        }
      }
    })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (owned && state === 'activated') onUnlocked?.()
  }, [owned, state, onUnlocked])

  if (!open) return null

  const packUrl = filmPackCheckoutUrl(lang)
  const creatorUrl = creatorCheckoutUrl(lang)

  const submit = async () => {
    if (!key.trim() || state === 'checking') return
    setState('checking')
    const kind = await activateLicense(key)
    setState(kind ? 'activated' : 'invalid')
    if (kind) {
      trackProActivated()
      onUnlocked?.()
    }
  }

  return (
    <div className="modal creator-offer film-pack-offer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card creator-offer__card" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost creator-offer__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="film-pack-offer__badge">{text.badge}</span>
        <h2 id={titleId} className="creator-offer__title">
          {text.title}
        </h2>
        <p className="creator-offer__copy">{text.body}</p>

        {checkoutNote === 'pending' && !owned ? (
          <>
            <p className="creator-offer__copy" role="status">
              {text.checkoutPending}
            </p>
            <div className="creator-offer__actions">
              <button type="button" className="btn btn--accent creator-offer__btn" onClick={() => setOpen(false)}>
                {text.continue}
              </button>
            </div>
          </>
        ) : owned ? (
          <>
            <p className="creator-offer__copy" role="status">
              {state === 'activated' || checkoutNote === 'activated' ? text.activated : text.included}
            </p>
            <div className="creator-offer__actions">
              <button type="button" className="btn btn--accent creator-offer__btn" onClick={() => setOpen(false)}>
                {text.continue}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="creator-offer__price">
              <p className="creator-offer__amount">{text.price}</p>
              <p className="creator-offer__term">{text.term}</p>
              <p className="creator-offer__term">{text.unlocks}</p>
            </div>
            <div className="creator-offer__actions">
              {packUrl ? (
                <a
                  className="btn btn--accent creator-offer__btn"
                  href={packUrl}
                  data-polar-checkout=""
                  data-polar-checkout-theme="dark"
                  aria-busy={checkout === 'loading'}
                  onClick={() => rememberFilmCheckoutLang(lang)}
                >
                  {checkout === 'loading' ? text.opening : text.buyPack}
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn--accent creator-offer__btn"
                  onClick={() => setKeyOpen(true)}
                >
                  {text.buyPack}
                </button>
              )}
              <a
                className="btn creator-offer__btn"
                href={creatorUrl}
                data-polar-checkout=""
                data-polar-checkout-theme="dark"
                onClick={() => {
                  try {
                    trackCreatorCtaClick('pro')
                  } catch {
                    // Checkout still opens if analytics throws.
                  }
                }}
              >
                {text.buyCreator}
              </a>
              <button type="button" className="btn btn--ghost creator-offer__btn" onClick={close}>
                {text.keepFree}
              </button>
            </div>
            <p className="creator-offer__caption">{text.creatorNote}</p>
            {checkoutNote === 'emailed' && (
              <p className="creator-offer__copy" role="status">
                {text.checkoutEmailed}
              </p>
            )}
            {packUrl && checkout === 'fallback' && (
              <p className="creator-offer__caption">
                {text.fallback}{' '}
                <a href={packUrl} target="_blank" rel="noopener noreferrer">
                  {text.buyPack}
                </a>
              </p>
            )}
            <div className="recover-key__row">
              <button
                type="button"
                className="btn btn--ghost creator-offer__key-toggle"
                aria-expanded={keyOpen}
                onClick={() => setKeyOpen((value) => !value)}
              >
                {text.haveKey}
              </button>
              <RecoverKey lang={lang} />
            </div>
            {keyOpen && (
              <form
                className="pro-dialog__form"
                onSubmit={(event) => {
                  event.preventDefault()
                  void submit()
                }}
              >
                <label htmlFor={inputId} className="pro-dialog__label">
                  {text.keyLabel}
                </label>
                <textarea
                  ref={keyRef}
                  id={inputId}
                  className="field pro-dialog__key"
                  rows={3}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  value={key}
                  placeholder={text.keyPlaceholder}
                  aria-invalid={state === 'invalid'}
                  onChange={(event) => {
                    setKey(event.target.value)
                    if (state === 'invalid') setState('idle')
                  }}
                />
                {state === 'invalid' && (
                  <p className="field-hint pro-dialog__error" role="alert">
                    {text.invalid}
                  </p>
                )}
                <button type="submit" className="btn btn--accent creator-offer__btn" disabled={!key.trim() || state === 'checking'}>
                  {state === 'checking' ? text.checking : text.activate}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
