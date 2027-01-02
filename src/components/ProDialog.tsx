import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { openProDialog, subscribeProDialogOpen, usePro } from '../hooks/usePro'
import { trackCreatorCtaClick, trackProActivated, type ProUnlockSource } from '../lib/analytics'
import { offerFreePath, offerKind, offerVisual } from '../lib/creatorOffer'
import { buildOfferPreview, revokeOfferPreview, sampleOfferPreview, type OfferPreview } from '../lib/offerPreview'
import { activatePro, deactivatePro } from '../lib/pro'
import { creatorCheckoutUrl } from '../site/creator'
import { ensurePolarCheckoutEmbed } from '../site/creatorCheckout'
import { RecoverKey } from './RecoverKey'
import type { PhotoSession } from '../types/edits'

/** A small "Creator" button that opens the dialog, shown next to a locked option. */
export function ProBadge({ source }: { source: ProUnlockSource }) {
  const { copy } = useEditorLang()
  return (
    <button type="button" className="pro-badge" onClick={() => openProDialog(source)} aria-label={copy.pro.unlock} title={copy.pro.unlock}>
      <span aria-hidden="true">✦</span>
      {copy.pro.badge}
    </button>
  )
}

function BeforeAfter({
  preview,
  beforeLabel,
  afterLabel,
  sliderLabel,
}: {
  preview: OfferPreview
  beforeLabel: string
  afterLabel: string
  sliderLabel: string
}) {
  const [split, setSplit] = useState(52)
  return (
    <div className="creator-offer__compare">
      <img className="creator-offer__shot" src={preview.afterUrl} alt="" />
      <img
        className="creator-offer__shot creator-offer__shot--before"
        src={preview.beforeUrl}
        alt=""
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      />
      <span className="creator-offer__tag creator-offer__tag--before">{beforeLabel}</span>
      <span className="creator-offer__tag creator-offer__tag--after">{afterLabel}</span>
      <span className="creator-offer__handle" style={{ left: `${split}%` }} aria-hidden="true" />
      <input
        className="creator-offer__slider"
        type="range"
        min={8}
        max={92}
        value={split}
        aria-label={sliderLabel}
        onChange={(event) => setSplit(Number(event.target.value))}
      />
    </div>
  )
}

/**
 * In-editor Creator offer: what this locked feature does, a before/after, the
 * one-time price, Polar checkout, a way to stay on the free editor, and key entry.
 */
export function ProDialog({ photo }: { photo: PhotoSession | null }) {
  const { copy, lang } = useEditorLang()
  const text = copy.pro
  const offer = text.offer
  const pro = usePro()
  const titleId = useId()
  const inputId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const keyRef = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [source, setSource] = useState<ProUnlockSource>('panel')
  const [key, setKey] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'invalid' | 'activated'>('idle')
  const [keyOpen, setKeyOpen] = useState(false)
  const [checkout, setCheckout] = useState<'idle' | 'loading' | 'ready' | 'fallback'>('idle')
  const [openingCheckout, setOpeningCheckout] = useState(false)
  const [preview, setPreview] = useState<OfferPreview>(() => sampleOfferPreview('upscale'))
  const close = useCallback(() => setOpen(false), [])

  useEffect(
    () =>
      subscribeProDialogOpen((next) => {
        setSource(next)
        setKey('')
        setState('idle')
        setKeyOpen(false)
        setCheckout('loading')
        setOpeningCheckout(false)
        setPreview(sampleOfferPreview(offerVisual(next)))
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
    if (!open) return
    let cancelled = false
    let current: OfferPreview | null = sampleOfferPreview(offerVisual(source))
    setPreview(current)
    void buildOfferPreview(source, photo).then((next) => {
      if (cancelled) {
        revokeOfferPreview(next)
        return
      }
      if (current && current.origin === 'photo') revokeOfferPreview(current)
      current = next
      setPreview(next)
    })
    return () => {
      cancelled = true
      revokeOfferPreview(current)
    }
  }, [open, source, photo?.id, photo?.edits, photo])

  if (!open) return null

  const kind = offerKind(source)
  const feature = offer.features[kind]
  const free = offer.free[offerFreePath(source)]
  const checkoutUrl = creatorCheckoutUrl(lang)

  const submit = async () => {
    if (!key.trim() || state === 'checking') return
    setState('checking')
    const ok = await activatePro(key)
    setState(ok ? 'activated' : 'invalid')
    if (ok) trackProActivated()
  }

  return (
    <div className="modal creator-offer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card creator-offer__card" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost creator-offer__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="pro-badge pro-badge--large" aria-hidden="true">
          ✦ {text.badge}
        </span>
        <h2 id={titleId} className="creator-offer__title">
          <span className="sr-only">{text.title}: </span>
          {feature.title}
        </h2>
        <p className="creator-offer__copy">{feature.body}</p>

        <BeforeAfter preview={preview} beforeLabel={offer.before} afterLabel={offer.after} sliderLabel={offer.slider} />
        <p className="creator-offer__caption">{preview.origin === 'photo' ? offer.fromPhoto : offer.sample}</p>

        {pro ? (
          <>
            <p className="creator-offer__copy" role="status">
              {state === 'activated' ? text.activated : text.active}
            </p>
            <div className="creator-offer__actions">
              <button type="button" className="btn btn--accent creator-offer__btn" onClick={close}>
                {offer.continue}
              </button>
              <button type="button" className="btn btn--ghost creator-offer__btn" onClick={() => deactivatePro()}>
                {text.remove}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="creator-offer__price">
              <p className="creator-offer__amount">{offer.price}</p>
              <p className="creator-offer__term">{offer.term}</p>
            </div>
            <div className="creator-offer__actions">
              <a
                className="btn btn--accent creator-offer__btn"
                href={checkoutUrl}
                data-polar-checkout=""
                data-polar-checkout-theme="dark"
                aria-busy={openingCheckout || checkout === 'loading'}
                onClick={() => {
                  setOpeningCheckout(true)
                  try {
                    trackCreatorCtaClick('pro')
                  } catch {
                    // Checkout still opens if analytics throws.
                  }
                }}
              >
                {openingCheckout ? offer.opening : offer.buy}
              </a>
              <button type="button" className="btn creator-offer__btn" onClick={close}>
                {offer.keepFree}
              </button>
            </div>
            {free ? <p className="creator-offer__free">{free}</p> : null}
            {checkout === 'fallback' && (
              <p className="creator-offer__caption">
                {offer.fallback}{' '}
                <a href={checkoutUrl} target="_blank" rel="noopener noreferrer">
                  {offer.buy}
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
                {offer.haveKey}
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
                <button
                  type="submit"
                  className="btn btn--accent creator-offer__btn"
                  disabled={!key.trim() || state === 'checking'}
                >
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
