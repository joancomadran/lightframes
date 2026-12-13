import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useEscapeToClose } from '../hooks/useEscapeToClose'
import { trackSupportDonateClicked } from '../lib/analytics'
import { donateHref } from '../lib/starNudge'
import { hideAds, subscribeSupportOpen } from '../lib/supporter'
import { CoffeeIcon } from './DonateButton'

/**
 * Opened by the X on an ad: buy a coffee, then hide the ads on this browser.
 * An honour system, so the hide button works whether or not a coffee was bought.
 */
export function SupportDialog() {
  const { copy } = useEditorLang()
  const text = copy.support
  const titleId = useId()
  const messageId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(
    () =>
      subscribeSupportOpen(() => {
        setDone(false)
        setOpen(true)
      }),
    [],
  )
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
          <CoffeeIcon size={22} />
        </span>
        <h2 id={titleId} className="star-nudge__title">
          {text.title}
        </h2>
        {done ? (
          <p id={messageId} className="star-nudge__copy" role="status">
            {text.hidden}
          </p>
        ) : (
          <>
            <p id={messageId} className="star-nudge__copy">
              {text.message}
            </p>
            <div className="star-nudge__actions">
              <a
                className="btn btn--accent star-nudge__action"
                href={donateHref()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackSupportDonateClicked()}
              >
                <CoffeeIcon size={15} />
                {text.donate}
              </a>
              <button
                type="button"
                className="btn star-nudge__action"
                onClick={() => {
                  hideAds()
                  setDone(true)
                }}
              >
                {text.hide}
              </button>
            </div>
          </>
        )}
        <button type="button" className="btn btn--ghost btn--sm star-nudge__later" onClick={close}>
          {done ? text.close : text.dismiss}
        </button>
      </div>
    </div>
  )
}
