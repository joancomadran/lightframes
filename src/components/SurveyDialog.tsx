import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { markStarNudgeOutcome } from '../lib/starNudge'
import {
  answerCloudAi,
  answerCloudPlan,
  answerReferral,
  answerSurvey,
  answerWhy,
  clearCloudAi,
  clearCloudPlan,
  clearReferral,
  clearWhy,
  CLOUD_AI_CHOICES,
  CLOUD_PLAN_CHOICES,
  isCloudAiChoice,
  isCloudPlanChoice,
  isReferralSource,
  isWhyChoice,
  readCloudAi,
  readCloudPlan,
  readReferral,
  readWhy,
  REFERRAL_SOURCES,
  WHY_CHOICES,
  dropAfterSurvey,
  neverSurvey,
  snoozeSurvey,
  subscribeSurvey,
  surveyClosed,
  SURVEY_USES,
  type CloudAiChoice,
  type CloudPlanChoice,
  type SurveyUse,
  type WhyChoice,
} from '../lib/survey'
import { ChatIcon } from './FeedbackDialog'
import { FeedbackForm } from './FeedbackForm'
import { Select, selectIsOpen } from './Select'
import { StarIcon, StarNudgeActions } from './StarNudge'

/**
 * After an export: "What do you use Lightframes for?" with one tap, then optional follow-ups and "What's missing?".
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
  const whyId = useId()
  const cloudAiId = useId()
  const cloudPlanId = useId()
  // Asked once: hidden on later cards if it was already answered.
  const [askReferral] = useState(() => !readReferral())
  const [askWhy] = useState(() => !readWhy())
  const [askCloudAi] = useState(() => !readCloudAi())
  const [askCloudPlan] = useState(() => !readCloudPlan())
  const [referral, setReferral] = useState('')
  const [why, setWhy] = useState('')
  const [cloudAi, setCloudAi] = useState('')
  const [cloudPlan, setCloudPlan] = useState('')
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
  useEscapeToClose(step !== 'closed', () => {
    if (selectIsOpen()) return
    close()
  })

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
      <button
        type="button"
        className="modal__backdrop"
        aria-label={text.close}
        tabIndex={-1}
        onClick={() => {
          if (selectIsOpen()) return
          close()
        }}
      />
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
              <OptionalChoice
                id={referralId}
                label={text.referralLabel}
                placeholder={text.optionalPlaceholder}
                clearLabel={text.noAnswer}
                thanks={text.referralThanks}
                value={referral}
                options={REFERRAL_SOURCES.map((source) => ({ value: source, label: text.referrals[source] }))}
                onPick={(value) => {
                  if (!value) {
                    setReferral('')
                    clearReferral()
                    return
                  }
                  if (!isReferralSource(value)) return
                  setReferral(value)
                  answerReferral(value)
                }}
              />
            )}
            {askWhy && (
              <OptionalChoice
                id={whyId}
                label={text.whyLabel}
                placeholder={text.optionalPlaceholder}
                clearLabel={text.noAnswer}
                thanks={text.referralThanks}
                value={why}
                options={WHY_CHOICES.map((choice) => ({ value: choice, label: text.why[choice] }))}
                onPick={(value) => {
                  if (!value) {
                    setWhy('')
                    clearWhy()
                    return
                  }
                  if (!isWhyChoice(value)) return
                  setWhy(value)
                  answerWhy(value as WhyChoice)
                }}
              />
            )}
            {askCloudAi && (
              <OptionalChoice
                id={cloudAiId}
                label={text.cloudAiLabel}
                placeholder={text.optionalPlaceholder}
                clearLabel={text.noAnswer}
                thanks={text.referralThanks}
                value={cloudAi}
                options={CLOUD_AI_CHOICES.map((choice) => ({ value: choice, label: text.cloudAi[choice] }))}
                onPick={(value) => {
                  if (!value) {
                    setCloudAi('')
                    clearCloudAi()
                    return
                  }
                  if (!isCloudAiChoice(value)) return
                  setCloudAi(value)
                  answerCloudAi(value as CloudAiChoice)
                }}
              />
            )}
            {askCloudPlan && (
              <OptionalChoice
                id={cloudPlanId}
                label={text.cloudPlanLabel}
                placeholder={text.optionalPlaceholder}
                clearLabel={text.noAnswer}
                thanks={text.referralThanks}
                value={cloudPlan}
                options={CLOUD_PLAN_CHOICES.map((choice) => ({ value: choice, label: text.cloudPlan[choice] }))}
                onPick={(value) => {
                  if (!value) {
                    setCloudPlan('')
                    clearCloudPlan()
                    return
                  }
                  if (!isCloudPlanChoice(value)) return
                  setCloudPlan(value)
                  answerCloudPlan(value as CloudPlanChoice)
                }}
              />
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

function OptionalChoice({
  id,
  label,
  placeholder,
  clearLabel,
  thanks,
  value,
  options,
  onPick,
}: {
  id: string
  label: string
  placeholder: string
  clearLabel: string
  thanks: string
  value: string
  options: { value: string; label: string }[]
  onPick: (value: string) => void
}) {
  return (
    <div className="survey__referral">
      <div className="survey__referral-head">
        <span className="feedback-form__label" id={id}>
          {label}
        </span>
        {value && (
          <span className="survey__referral-thanks" role="status">
            {thanks}
          </span>
        )}
      </div>
      <Select
        labelId={id}
        value={value}
        placeholder={placeholder}
        clearLabel={clearLabel}
        options={options}
        onChange={onPick}
      />
    </div>
  )
}
