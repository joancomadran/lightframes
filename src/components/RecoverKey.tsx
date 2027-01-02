import { useId, useState } from 'react'
import { recoverCopy } from '../lib/recoverCopy'

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z0-9.-]+$/i

/** Ask for the checkout email and have the server re-send any matching key. */
export function RecoverKey({ lang }: { lang: 'en' | 'es' }) {
  const text = recoverCopy[lang]
  const emailId = useId()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'invalid' | 'done' | 'failed'>('idle')

  const submit = async () => {
    const value = email.trim()
    if (!EMAIL.test(value) || state === 'sending') {
      setState('invalid')
      return
    }
    setState('sending')
    try {
      const response = await fetch('/api/recover-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: value, language: lang, company_website: trap }),
      })
      setState(response.ok ? 'done' : 'failed')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="recover-key">
      <button type="button" className="recover-key__link" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {text.link}
      </button>
      {open && state !== 'done' && (
        <form
          className="recover-key__form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <label htmlFor={emailId} className="pro-dialog__label">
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
            aria-invalid={state === 'invalid'}
            onChange={(event) => {
              setEmail(event.target.value)
              if (state === 'invalid' || state === 'failed') setState('idle')
            }}
          />
          <input
            className="recover-key__trap"
            type="text"
            name="company_website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={trap}
            onChange={(event) => setTrap(event.target.value)}
          />
          {state === 'invalid' && (
            <p className="field-hint pro-dialog__error" role="alert">
              {text.invalid}
            </p>
          )}
          {state === 'failed' && (
            <p className="field-hint pro-dialog__error" role="alert">
              {text.failed}
            </p>
          )}
          <button type="submit" className="btn btn--sm" disabled={state === 'sending'}>
            {state === 'sending' ? text.sending : text.send}
          </button>
        </form>
      )}
      {state === 'done' && (
        <p className="recover-key__done" role="status">
          {text.done}
        </p>
      )}
    </div>
  )
}
