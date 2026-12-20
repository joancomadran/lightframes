import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { openProDialog, subscribeProDialogOpen, usePro } from '../hooks/usePro'
import { trackCreatorCtaClick, trackProActivated, type ProUnlockSource } from '../lib/analytics'
import { activatePro, deactivatePro } from '../lib/pro'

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

/**
 * What Creator adds, and a field for a key. Creator is not on sale yet: the dialog
 * says so and links to the Creator page to be told when it launches.
 */
export function ProDialog() {
  const { copy, lang } = useEditorLang()
  const text = copy.pro
  const pro = usePro()
  const titleId = useId()
  const inputId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'invalid' | 'activated'>('idle')
  const close = useCallback(() => setOpen(false), [])

  useEffect(
    () =>
      subscribeProDialogOpen(() => {
        setKey('')
        setState('idle')
        setOpen(true)
      }),
    [],
  )
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])
  useEscapeToClose(open, close)

  if (!open) return null

  const submit = async () => {
    if (!key.trim() || state === 'checking') return
    setState('checking')
    const ok = await activatePro(key)
    setState(ok ? 'activated' : 'invalid')
    if (ok) trackProActivated()
  }

  return (
    <div className="modal star-nudge" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card star-nudge__card pro-dialog" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost star-nudge__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="pro-badge pro-badge--large" aria-hidden="true">
          ✦ {text.badge}
        </span>
        <h2 id={titleId} className="star-nudge__title">
          {text.title}
        </h2>
        <p className="star-nudge__copy">{text.intro}</p>
        <ul className="pro-dialog__features">
          {text.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
        {pro ? (
          <>
            <p className="star-nudge__copy" role="status">
              {state === 'activated' ? text.activated : text.active}
            </p>
            <div className="star-nudge__actions">
              <button type="button" className="btn btn--accent star-nudge__action" onClick={close}>
                {text.close}
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deactivatePro()}>
                {text.remove}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="star-nudge__copy">{text.notOnSale}</p>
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
              <div className="star-nudge__actions">
                <button type="submit" className="btn btn--accent star-nudge__action" disabled={!key.trim() || state === 'checking'}>
                  {state === 'checking' ? text.checking : text.activate}
                </button>
                <a
                  className="btn star-nudge__action"
                  href={lang === 'es' ? '/es/creator?source=pro' : '/creator?source=pro'}
                  target="_blank"
                  rel="noopener"
                  onClick={() => {
                    try {
                      trackCreatorCtaClick('pro')
                    } catch {
                      // The link still opens if analytics throws.
                    }
                  }}
                >
                  {text.notify}
                </a>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
