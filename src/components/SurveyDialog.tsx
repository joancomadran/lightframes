import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { markStarNudgeOutcome } from '../lib/starNudge'
import {
  answerReferral,
  answerSurvey,
  isReferralSource,
  readReferral,
  REFERRAL_SOURCES,
  dropAfterSurvey,
  neverSurvey,
  snoozeSurvey,
  subscribeSurvey,
  surveyClosed,
  SURVEY_USES,
  type SurveyUse,
} from '../lib/survey'
import { ChatIcon } from './FeedbackDialog'
import { FeedbackForm } from './FeedbackForm'
import { StarIcon, StarNudgeActions } from './StarNudge'

/**
 * After an export: "What do you use Lightframes for?" with one tap, then an optional "What's missing?".
 * Closing before answering (×, Escape, backdrop, "Not now") waits a week; "Don't ask again" ends it.
 * Once an answer is sent, the same card ends with the star and the coffee; otherwise, however it
 * closes, the export's thank-you (if due today) opens next.
 */
export function SurveyDialog() {
  const { copy } = useEditorLang()
  const text = copy.survey
  const titleId = useId()
  const messageId = useId()
  const referralId = useId()
  // Asked once: hidden on later cards if it was already answered.
  const [askReferral] = useState(() => !readReferral())
  const [referral, setReferral] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<'closed' | 'ask' | 'thanks' | 'sent'>('closed')

  useEffect(() => subscribeSurvey(() => setStep('ask')), [])
  useEffect(() => {
    if (step !== 'closed') ref.current?.focus()
  }, [step])

  const close = useCallback(() => {
    if (step === 'ask') snoozeSurvey()
    if (step === 'sent') markStarNudgeOutcome('dismissed')
    setStep('closed')
    surveyClosed()
  }, [step])
  useEscapeToClose(step !== 'closed', close)

  if (step === 'closed') return null

  const answer = (use: SurveyUse) => {
    answerSurvey(use)
    setStep('thanks')
  }

  const sent = () => {
    dropAfterSurvey()
    setStep('sent')
  }

  const picked = (outcome: 'clicked' | 'donated') => {
    markStarNudgeOutcome(outcome)
    setStep('closed')
    surveyClosed()
  }

  return (
    <div className="modal star-nudge survey" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card star-nudge__card" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost star-nudge__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="star-nudge__badge" aria-hidden="true">
          {step === 'sent' ? <StarIcon size={22} /> : <ChatIcon size={22} />}
        </span>
        {step === 'sent' ? (
          <>
            <h2 id={titleId} className="star-nudge__title">
              {text.sentTitle}
            </h2>
            <p id={messageId} className="star-nudge__copy">
              {copy.starNudge.message}
            </p>
            <StarNudgeActions onPick={picked} />
            <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={close}>
              {copy.starNudge.dismiss}
            </button>
          </>
        ) : step === 'ask' ? (
          <>
            <h2 id={titleId} className="star-nudge__title">
              {text.title}
            </h2>
            <p id={messageId} className="star-nudge__copy">
              {text.question}
            </p>
            <div className="survey__options" role="group" aria-label={text.question}>
              {SURVEY_USES.map((use) => (
                <button key={use} type="button" className="btn survey__option" onClick={() => answer(use)}>
                  {text.options[use]}
                </button>
              ))}
            </div>
            <div className="survey__later">
              <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={close}>
                {text.later}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm star-nudge__later"
                onClick={() => {
                  neverSurvey()
                  setStep('closed')
                  surveyClosed()
                }}
              >
                {text.never}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id={titleId} className="star-nudge__title">
              {text.thanksTitle}
            </h2>
            <p id={messageId} className="star-nudge__copy">
              {text.thanksMessage}
            </p>
            {askReferral && (
              <div className="survey__referral">
                <label className="feedback-form__label" htmlFor={referralId}>
                  {text.referralLabel}
                </label>
                <div className="survey__referral-row">
                  <select
                    id={referralId}
                    className="field"
                    value={referral}
                    onChange={(event) => {
                      const value = event.target.value
                      if (!isReferralSource(value)) return
                      setReferral(value)
                      answerReferral(value)
                    }}
                  >
                    <option value="" disabled>
                      {text.referralPlaceholder}
                    </option>
                    {REFERRAL_SOURCES.map((source) => (
                      <option key={source} value={source}>
                        {text.referrals[source]}
                      </option>
                    ))}
                  </select>
                  {referral && (
                    <span className="survey__referral-thanks" role="status">
                      {text.referralThanks}
                    </span>
                  )}
                </div>
              </div>
            )}
            <FeedbackForm source="export" onSent={sent} />
            <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={close}>
              {text.close}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
