import { useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackCreatorCtaClick } from '../lib/analytics'
import { QuietBoundary } from './QuietBoundary'

export const CREATOR_CARD_KEY = 'lightframes:creator-card'

function dismissed(): boolean {
  try {
    return localStorage.getItem(CREATOR_CARD_KEY) === 'dismissed'
  } catch {
    return false
  }
}

function CreatorCardView() {
  const { lang, copy } = useEditorLang()
  const text = copy.creator.card
  const [hidden, setHidden] = useState(dismissed)
  if (hidden) return null

  const href = lang === 'es' ? '/es/creator?source=filmstrip' : '/creator?source=filmstrip'

  return (
    <aside className="creator-card" aria-label={text.label}>
      <a
        className="creator-card__link"
        href={href}
        onClick={() => {
          try {
            trackCreatorCtaClick('filmstrip')
          } catch {
            // The link still navigates if analytics throws.
          }
        }}
      >
        <span className="creator-card__tag">{text.tag}</span>
        <span className="creator-card__text">{text.text}</span>
        <span className="creator-card__cta">{text.cta} →</span>
      </a>
      <button
        type="button"
        className="creator-card__close"
        aria-label={text.dismiss}
        title={text.dismiss}
        onClick={() => {
          try {
            localStorage.setItem(CREATOR_CARD_KEY, 'dismissed')
          } catch {
            // Private mode: hidden for this page only.
          }
          setHidden(true)
        }}
      >
        ×
      </button>
    </aside>
  )
}

/** Creator teaser at the foot of the filmstrip, above the ad. The × hides it for good on this browser. */
export function CreatorCard() {
  return (
    <QuietBoundary>
      <CreatorCardView />
    </QuietBoundary>
  )
}
