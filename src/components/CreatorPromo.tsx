import type { CSSProperties } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { usePro } from '../hooks/usePro'
import { trackCreatorCtaClick } from '../lib/analytics'
import { QuietBoundary } from './QuietBoundary'

type CreatorPromoProps = {
  /** Where it sits, for the stats: the sidebar (and the studios' sidebars) or the filmstrip. */
  source: 'sidebar' | 'filmstrip'
  height: number
}

function CreatorPromoView({ source, height }: CreatorPromoProps) {
  const { lang, copy } = useEditorLang()
  const creator = usePro()
  if (creator) return null

  const text = copy.creator.promo
  const href = lang === 'es' ? `/es/creator?source=${source}` : `/creator?source=${source}`
  const style = { '--ad-height': `${height}px` } as CSSProperties

  return (
    <aside className="pick-slot pick-slot--creator" data-pick={source} style={style} aria-label={text.label}>
      <a
        className="creator-promo"
        href={href}
        onClick={() => {
          try {
            trackCreatorCtaClick(source)
          } catch {
            // The link still navigates if analytics throws.
          }
        }}
      >
        <span className="creator-promo__tag">✦ Creator</span>
        <span className="creator-promo__title">{text.title}</span>
        <ul className="creator-promo__list">
          {text.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
        <span className="creator-promo__price">{text.price}</span>
        <span className="creator-promo__cta">{text.cta} →</span>
      </a>
    </aside>
  )
}

/**
 * Where the ads used to be: what Creator adds, linking to its page. Hidden once a
 * Creator key is active in this browser.
 */
export function CreatorPromo(props: CreatorPromoProps) {
  return (
    <QuietBoundary>
      <CreatorPromoView {...props} />
    </QuietBoundary>
  )
}

function CreatorFabView() {
  const { lang, copy } = useEditorLang()
  const creator = usePro()
  if (creator) return null
  const href = lang === 'es' ? '/es/creator?source=fab' : '/creator?source=fab'
  return (
    <a
      className="creator-fab"
      href={href}
      title={copy.creator.promo.title}
      onClick={() => {
        try {
          trackCreatorCtaClick('fab')
        } catch {
          // The link still navigates if analytics throws.
        }
      }}
    >
      <span className="creator-fab__star" aria-hidden="true">✦</span>
      <span className="creator-fab__label">{copy.creator.promo.fab}</span>
    </a>
  )
}

/** Phones: a Creator pill pinned top-left on the photo, in place of the promo card. */
export function CreatorFab() {
  return (
    <QuietBoundary>
      <CreatorFabView />
    </QuietBoundary>
  )
}
