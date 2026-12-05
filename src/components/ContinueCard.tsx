import { useEffect } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackContinueCardShown } from '../lib/analytics'
import { relativeEdited } from '../lib/savedWork'
import type { SessionOffer } from '../lib/sessionStore'
import { QuietBoundary } from './QuietBoundary'

const shownOffers = new Set<string>()

export type ContinueOffer = SessionOffer & {
  /** Object URL for the stored thumb, or null when there wasn't a cheap one. */
  thumbUrl: string | null
  /** When the card was offered, so the relative time does not tick during render. */
  offeredAt: number
}

type ContinueCardProps = {
  offer: ContinueOffer
  onContinue: () => void
  onFresh: () => void
}

function ContinueCardView({ offer, onContinue, onFresh }: ContinueCardProps) {
  const { copy, lang } = useEditorLang()
  const when = relativeEdited(offer.updatedAt, offer.offeredAt, lang)

  useEffect(() => {
    const key = `${offer.photoCount}:${offer.updatedAt}`
    if (shownOffers.has(key)) return
    shownOffers.add(key)
    trackContinueCardShown()
  }, [offer.photoCount, offer.updatedAt])

  return (
    <section className="quiet-card continue-card" aria-label={copy.saved.continueTitle}>
      {offer.thumbUrl ? <img className="quiet-card__thumb" src={offer.thumbUrl} alt="" /> : null}
      <div className="quiet-card__body">
        <p className="quiet-card__title">{copy.saved.continueTitle}</p>
        <p className="quiet-card__meta">
          {copy.saved.photos(offer.photoCount)}
          <span aria-hidden="true"> · </span>
          <span>{when}</span>
        </p>
        <div className="quiet-card__actions">
          <button type="button" className="btn btn--accent btn--sm" onClick={onContinue}>
            {copy.saved.continue}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onFresh}>
            {copy.saved.fresh}
          </button>
        </div>
      </div>
    </section>
  )
}

/** Offered when a saved session is waiting. A render error here leaves the empty editor up. */
export function ContinueCard(props: ContinueCardProps) {
  return (
    <QuietBoundary>
      <ContinueCardView {...props} />
    </QuietBoundary>
  )
}
