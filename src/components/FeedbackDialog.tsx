import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { openFeedback, subscribeFeedbackOpen } from '../lib/feedback'
import { FeedbackForm } from './FeedbackForm'

export function ChatIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5h16v10H9l-5 4z" />
    </svg>
  )
}

/** Pill that opens the "What's missing?" dialog. Sits with the GitHub and coffee links. */
/** `compact` fits the sidebar row; the full question stays in the tooltip. */
export function FeedbackLink({ compact = false }: { compact?: boolean }) {
  const { copy } = useEditorLang()
  return (
    <button type="button" className="feedback-pill" title={copy.feedback.linkTitle} onClick={openFeedback}>
      <ChatIcon />
      <span className="pill__label">{compact ? copy.feedback.linkCompact : copy.feedback.link}</span>
    </button>
  )
}

/** One dialog for the whole editor, opened by any FeedbackLink. */
export function FeedbackDialog() {
  const { copy } = useEditorLang()
  const text = copy.feedback
  const titleId = useId()
  const messageId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => subscribeFeedbackOpen(() => setOpen(true)), [])
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])
  useEscapeToClose(open, close)

  if (!open) return null

  return (
    <div className="modal star-nudge" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card star-nudge__card" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost star-nudge__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="star-nudge__badge" aria-hidden="true">
          <ChatIcon size={22} />
        </span>
        <h2 id={titleId} className="star-nudge__title">
          {text.title}
        </h2>
        <p id={messageId} className="star-nudge__copy">
          {text.message}
        </p>
        <FeedbackForm source="link" />
      </div>
    </div>
  )
}
