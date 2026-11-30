import { useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { markStarNudgeOutcome, starNudgeHref, subscribeStarNudge } from '../lib/starNudge'

/**
 * One-time card after the second successful export. Non-modal: it never blocks the editor.
 * Escape dismisses it unless a real dialog is open or the user is typing in a field.
 */
export function StarNudge() {
  const { copy } = useEditorLang()
  const text = copy.starNudge
  const labelId = useId()
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => subscribeStarNudge(() => setOpen(true)), [])

  useEffect(() => {
    if (!open) return
    ref.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (document.querySelector('[aria-modal="true"]')) return
      const target = event.target instanceof HTMLElement ? event.target : null
      const inField =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (inField && !ref.current?.contains(target)) return
      setOpen(false)
      markStarNudgeOutcome('dismissed')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  const dismiss = () => {
    setOpen(false)
    markStarNudgeOutcome('dismissed')
  }

  return (
    <aside
      ref={ref}
      className="star-nudge"
      role="dialog"
      aria-modal="false"
      aria-labelledby={labelId}
      tabIndex={-1}
    >
      <p id={labelId} className="star-nudge__copy">
        {text.message}
      </p>
      <div className="star-nudge__actions">
        <a
          className="btn btn--sm btn--accent"
          href={starNudgeHref()}
          target="_blank"
          rel="noopener"
          onClick={() => {
            setOpen(false)
            markStarNudgeOutcome('clicked')
          }}
        >
          {text.action}
        </a>
        <button
          type="button"
          className="btn btn--icon btn--ghost star-nudge__dismiss"
          onClick={dismiss}
          aria-label={text.dismiss}
        >
          ×
        </button>
      </div>
    </aside>
  )
}
