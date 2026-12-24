import { useId, useState, type FormEvent } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { PHONE_QUERY } from '../hooks/useMediaQuery'
import type { FeedbackSource } from '../lib/analytics'
import { APP_VERSION } from '../lib/appUpdate'
import { FEEDBACK_MAX_LENGTH, sendFeedback, type FeedbackResult } from '../lib/feedback'
import { readCloudAi, readCloudPlan, readReferral, readWhy, surveyUse } from '../lib/survey'

type Status = 'idle' | 'sending' | Exclude<FeedbackResult, 'ok'> | 'sent'

function device(): 'phone' | 'desktop' {
  try {
    return window.matchMedia(PHONE_QUERY).matches ? 'phone' : 'desktop'
  } catch {
    return 'desktop'
  }
}

/** One answer box and an optional email. Sends text only: never a photo, file name or metadata. */
export function FeedbackForm({
  source,
  placeholder,
  onSent,
}: {
  source: FeedbackSource
  placeholder?: string
  /** Called once the answer is sent, instead of showing the thank-you line here. */
  onSent?: () => void
}) {
  const { lang, copy } = useEditorLang()
  const text = copy.feedback
  const messageId = useId()
  const emailId = useId()
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  if (status === 'sent') {
    return (
      <p className="feedback-form__thanks" role="status">
        {text.thanks}
      </p>
    )
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (status === 'sending') return
    if (!message.trim()) {
      setStatus('invalid')
      return
    }
    setStatus('sending')
    const use = surveyUse()
    const referral = readReferral()
    const why = readWhy()
    const cloudAi = readCloudAi()
    const cloudPlan = readCloudPlan()
    const result = await sendFeedback({
      message,
      email,
      source,
      language: lang,
      device: device(),
      version: APP_VERSION,
      company_website: honeypot,
      ...(use ? { use } : {}),
      ...(referral ? { referral } : {}),
      ...(why ? { why } : {}),
      ...(cloudAi ? { cloudAi } : {}),
      ...(cloudPlan ? { cloudPlan } : {}),
    })
    setStatus(result === 'ok' ? 'sent' : result)
    if (result === 'ok') onSent?.()
  }

  const error = status !== 'idle' && status !== 'sending' ? text.errors[status] : null

  return (
    <form className="feedback-form" onSubmit={submit} noValidate>
      <label className="feedback-form__label" htmlFor={messageId}>
        {text.label}
      </label>
      <textarea
        id={messageId}
        className="field feedback-form__message"
        rows={3}
        maxLength={FEEDBACK_MAX_LENGTH}
        placeholder={placeholder ?? text.placeholder}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      <label className="feedback-form__label" htmlFor={emailId}>
        {text.emailLabel}
      </label>
      <input
        id={emailId}
        className="field"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder={text.emailPlaceholder}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <input
        className="feedback-form__trap"
        type="text"
        name="company_website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={honeypot}
        onChange={(event) => setHoneypot(event.target.value)}
      />
      {error && (
        <p className="feedback-form__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--accent feedback-form__send" disabled={status === 'sending'}>
        {status === 'sending' ? text.sending : text.send}
      </button>
      <p className="feedback-form__privacy">{text.privacy}</p>
    </form>
  )
}
