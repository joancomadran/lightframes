import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import {
  answerSurvey,
  neverSurvey,
  snoozeSurvey,
  subscribeSurvey,
  surveyClosed,
  SURVEY_USES,
  type SurveyUse,
} from '../lib/survey'
import { ChatIcon } from './FeedbackDialog'
import { FeedbackForm } from './FeedbackForm'

/**
 * After an export: "What do you use Lightframes for?" with one tap, then an optional "What's missing?".
 * Closing before answering (×, Escape, backdrop, "Not now") waits a week; "Don't ask again" ends it.
 * However it closes, the export's thank-you (if due today) opens next.
 */
export function SurveyDialog() {
  const { copy } = useEditorLang()
  const text = copy.survey
  const titleId = useId()
  const messageId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<'closed' | 'ask' | 'thanks'>('closed')

  useEffect(() => subscribeSurvey(() => setStep('ask')), [])
  useEffect(() => {
    if (step !== 'closed') ref.current?.focus()
  }, [step])

  const close = useCallback(() => {
    if (step === 'ask') snoozeSurvey()
    setStep('closed')
    surveyClosed()
  }, [step])
  useEscapeToClose(step !== 'closed', close)

  if (step === 'closed') return null

  const answer = (use: SurveyUse) => {
    answerSurvey(use)
    setStep('thanks')
  }

  return (
    <div className="modal star-nudge survey" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
      <button type="button" className="modal__backdrop" aria-label={text.close} tabIndex={-1} onClick={close} />
      <div ref={ref} className="modal__card star-nudge__card" tabIndex={-1}>
        <button type="button" className="btn btn--icon btn--ghost star-nudge__close" onClick={close} aria-label={text.close}>
          ×
        </button>
        <span className="star-nudge__badge" aria-hidden="true">
          <ChatIcon size={22} />
        </span>
        {step === 'ask' ? (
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
            <FeedbackForm source="export" />
            <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={close}>
              {text.close}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
