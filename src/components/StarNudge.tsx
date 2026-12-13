import { useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { donateHref, markStarNudgeOutcome, starNudgeHref, subscribeStarNudge } from '../lib/starNudge'
import { afterSurveyCloses } from '../lib/survey'
import { CoffeeIcon } from './DonateButton'

const STAR_PATH =
  'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z'

export function StarIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d={STAR_PATH} />
    </svg>
  )
}

/** The star and coffee links, shared by this modal and the question's last step. */
export function StarNudgeActions({ onPick }: { onPick: (outcome: 'clicked' | 'donated') => void }) {
  const { copy } = useEditorLang()
  const text = copy.starNudge
  return (
    <div className="star-nudge__actions">
      <a className="btn btn--accent star-nudge__action" href={starNudgeHref()} target="_blank" rel="noopener" onClick={() => onPick('clicked')}>
        <StarIcon size={15} />
        {text.action}
      </a>
      <a
        className="btn star-nudge__action"
        href={donateHref()}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onPick('donated')}
      >
        <CoffeeIcon size={15} />
        {text.donate}
      </a>
    </div>
  )
}

/**
 * Thank-you modal after a successful export (at most once a day): a GitHub star or a coffee.
 * When the "What do you use Lightframes for?" question opens on the same export, this waits for it to close,
 * unless the question ends with these same links itself (after an answer is sent).
 * Escape, the backdrop, "Not now", × and either link close it until the next export.
 */
export function StarNudge() {
  const { copy } = useEditorLang()
  const text = copy.starNudge
  const titleId = useId()
  const messageId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => subscribeStarNudge(() => afterSurveyCloses(() => setOpen(true))), [])

  const close = (outcome: 'dismissed' | 'clicked' | 'donated') => {
    setOpen(false)
    markStarNudgeOutcome(outcome)
  }

  useEffect(() => {
    if (!open) return
    ref.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Capture phase + stopPropagation: Escape closes this modal, not whatever is under it.
      event.stopPropagation()
      setOpen(false)
      markStarNudgeOutcome('dismissed')
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null

  return (
    <div className="modal star-nudge" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={() => close('dismissed')} />
      <div ref={ref} className="modal__card star-nudge__card" tabIndex={-1}>
        <button
          type="button"
          className="btn btn--icon btn--ghost star-nudge__close"
          onClick={() => close('dismissed')}
          aria-label={text.close}
        >
          ×
        </button>
        <span className="star-nudge__badge" aria-hidden="true">
          <StarIcon size={22} />
        </span>
        <h2 id={titleId} className="star-nudge__title">
          {text.title}
        </h2>
        <p id={messageId} className="star-nudge__copy">
          {text.message}
        </p>
        <StarNudgeActions onPick={close} />
        <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={() => close('dismissed')}>
          {text.dismiss}
        </button>
      </div>
    </div>
  )
}
