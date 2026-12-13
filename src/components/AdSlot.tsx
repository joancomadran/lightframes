import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  AD_CONTACT_URL,
  AD_ROTATE_MS,
  AMAZON_DISCLOSURE,
  SLOT_ADS,
  adIndex,
  amazonUrl,
  isHouseAd,
  type SlotAd,
} from '../lib/affiliate'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackCreatorCtaClick } from '../lib/analytics'

type AdSlotProps = {
  id: string
  height: number
  label?: string
}

// Empty placeholders are visible in dev so the layout can be checked; production opts in via the env flag.
const placeholdersEnabled = import.meta.env.VITE_ADS_ENABLED === 'true' || import.meta.env.DEV

// One random starting point per page load, shared by every slot so their offsets keep them apart.
const rotationSeed = Math.floor(Math.random() * 1000)

/** Advances every AD_ROTATE_MS, except while the tab is hidden or the reader is on the card. */
function useRotationStep(enabled: boolean, paused: () => boolean): number {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const timer = window.setInterval(() => {
      if (document.hidden || paused()) return
      setStep((current) => current + 1)
    }, AD_ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [enabled, paused])
  return step
}

/** The corner X: removing ads is a Creator perk, so it leads to the Creator page and counts the click. */
function RemoveAdsLink() {
  const { lang, copy } = useEditorLang()
  const label = copy.creator.removeAds
  return (
    <a
      className="pick-slot__remove"
      href={lang === 'es' ? '/es/creator?source=ad' : '/creator?source=ad'}
      target="_blank"
      rel="noopener"
      aria-label={label}
      title={label}
      onClick={() => {
        try {
          trackCreatorCtaClick('ad')
        } catch {
          // The link still navigates if analytics throws.
        }
      }}
    >
      <span className="pick-slot__remove-text">{label}</span>
      <span aria-hidden="true">×</span>
    </a>
  )
}

/** Reserved monetization region: rotates through the slot's affiliate picks, else a placeholder. No network. */
export function AdSlot({ id, height, label = 'Sponsored' }: AdSlotProps) {
  const { copy } = useEditorLang()
  const slot = SLOT_ADS[id]
  const count = slot?.entries.length ?? 0
  const engaged = useRef(false)
  const [isPaused] = useState(() => () => engaged.current)
  const step = useRotationStep(count > 1, isPaused)
  const style = { '--ad-height': `${height}px` } as CSSProperties

  if (slot && count > 0) {
    const entry = slot.entries[adIndex(rotationSeed, slot.offset, step, count)]
    const hold = {
      onPointerEnter: () => (engaged.current = true),
      onPointerLeave: () => (engaged.current = false),
      onFocus: () => (engaged.current = true),
      onBlur: () => (engaged.current = false),
    }

    if (isHouseAd(entry)) {
      const house = copy.houseAd
      return (
        <aside className="pick-slot pick-slot--affiliate pick-slot--house" data-pick={id} style={style} aria-label={house.label} {...hold}>
          <a
            className="pick-card"
            href={AD_CONTACT_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={house.ctaTitle}
          >
            <span className="pick-card__body">
              <span className="pick-card__title">{id === 'filmstrip' ? house.shortTitle : house.title}</span>
              <span className="pick-card__detail">{house.detail}</span>
              <span className="pick-card__cta">{house.cta} ↗</span>
            </span>
          </a>
          <RemoveAdsLink />
        </aside>
      )
    }

    return (
      <aside className="pick-slot pick-slot--affiliate" data-pick={id} style={style} aria-label={label} {...hold}>
        <a
          className="pick-card"
          href={amazonUrl(entry)}
          target="_blank"
          rel="sponsored noopener noreferrer"
          title={AMAZON_DISCLOSURE}
        >
          <span className="pick-card__badge">Ad</span>
          <span className="pick-card__media">
            {entry.image ? <img src={entry.image} alt="" loading="lazy" /> : <ProductArt art={entry.art} />}
          </span>
          <span className="pick-card__body">
            <span className="pick-card__title">{entry.title}</span>
            <span className="pick-card__detail">{entry.detail}</span>
            <span className="pick-card__cta">{entry.cta} ↗</span>
          </span>
        </a>
        <RemoveAdsLink />
      </aside>
    )
  }

  if (!placeholdersEnabled) return null
  return (
    <aside className="pick-slot" data-pick={id} style={style} aria-label={label}>
      <span className="pick-slot__label">{label}</span>
      <span className="pick-slot__hint">Ad slot reserved</span>
    </aside>
  )
}

/** Brand-free product drawings, so the card has a picture without hosting Amazon's images. */
function ProductArt({ art }: { art: SlotAd['art'] }) {
  if (art === 'ssd') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <defs>
          <linearGradient id="pick-ssd-body" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6d7c93" />
            <stop offset="1" stopColor="#2b3442" />
          </linearGradient>
          <linearGradient id="pick-ssd-band" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c3ccd9" />
            <stop offset="0.5" stopColor="#8e9bb0" />
            <stop offset="1" stopColor="#6f7c92" />
          </linearGradient>
        </defs>
        <rect x="8" y="22" width="64" height="56" rx="9" fill="url(#pick-ssd-body)" />
        <rect x="26" y="22" width="28" height="56" fill="url(#pick-ssd-band)" />
        <rect x="8" y="22" width="64" height="56" rx="9" fill="none" stroke="rgba(255,255,255,0.18)" />
        <rect x="72" y="44" width="3" height="12" rx="1.5" fill="#151a21" />
        <circle cx="16" cy="30" r="1.6" fill="#c8f560" />
      </svg>
    )
  }
  if (art === 'reader') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <rect x="34" y="6" width="12" height="16" rx="3" fill="#aab3c0" />
        <rect x="18" y="20" width="44" height="62" rx="8" fill="#39424f" stroke="rgba(255,255,255,0.18)" />
        <rect x="27" y="66" width="26" height="5" rx="2.5" fill="#12161c" />
        <path d="M29 32h17l6 6v24H29z" fill="#1d1f22" stroke="rgba(255,255,255,0.2)" />
        <rect x="32" y="44" width="17" height="12" fill="#e7b84a" />
        <circle cx="25" cy="27" r="1.6" fill="#c8f560" />
      </svg>
    )
  }
  if (art === 'lens') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <defs>
          <radialGradient id="pick-lens-glass" cx="0.38" cy="0.35" r="0.75">
            <stop offset="0" stopColor="#7fb6d9" />
            <stop offset="0.55" stopColor="#274a66" />
            <stop offset="1" stopColor="#0d1620" />
          </radialGradient>
        </defs>
        <circle cx="40" cy="50" r="34" fill="#1d1f22" stroke="rgba(255,255,255,0.22)" />
        <circle cx="40" cy="50" r="27" fill="#2b3038" />
        <circle cx="40" cy="50" r="20" fill="url(#pick-lens-glass)" />
        <ellipse cx="33" cy="42" rx="6" ry="3.5" fill="rgba(255,255,255,0.35)" transform="rotate(-35 33 42)" />
        <circle cx="40" cy="20" r="1.6" fill="#c8f560" />
      </svg>
    )
  }
  if (art === 'tripod') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <g stroke="#8e9bb0" strokeWidth="4" strokeLinecap="round">
          <path d="M40 38 16 92" />
          <path d="M40 38 64 92" />
          <path d="M40 38v52" />
        </g>
        <rect x="34" y="30" width="12" height="10" rx="2" fill="#39424f" />
        <rect x="22" y="10" width="36" height="22" rx="4" fill="#1d1f22" stroke="rgba(255,255,255,0.2)" />
        <circle cx="40" cy="21" r="7" fill="#274a66" stroke="#8e9bb0" />
        <rect x="27" y="6" width="9" height="5" rx="1.5" fill="#39424f" />
      </svg>
    )
  }
  if (art === 'calibrator') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <rect x="6" y="20" width="68" height="46" rx="5" fill="#1d1f22" stroke="rgba(255,255,255,0.2)" />
        {['#e5484d', '#f2c94c', '#46a758', '#3e9bdc', '#8e6fd8'].map((fill, index) => (
          <rect key={fill} x={11 + index * 11.6} y="25" width="11.6" height="36" fill={fill} />
        ))}
        <rect x="34" y="66" width="12" height="12" fill="#39424f" />
        <rect x="24" y="78" width="32" height="5" rx="2.5" fill="#6d7c93" />
        <path d="M40 8v20" stroke="#aab3c0" strokeWidth="2" />
        <circle cx="40" cy="43" r="12" fill="#2b3038" stroke="#c3ccd9" strokeWidth="2" />
        <circle cx="40" cy="43" r="4" fill="#0d1620" />
      </svg>
    )
  }
  if (art === 'bag') {
    return (
      <svg viewBox="0 0 80 100" aria-hidden="true">
        <path d="M30 20v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#8e9bb0" strokeWidth="4" />
        <rect x="14" y="18" width="52" height="74" rx="14" fill="#39424f" stroke="rgba(255,255,255,0.18)" />
        <rect x="22" y="52" width="36" height="30" rx="6" fill="#2b3038" stroke="rgba(255,255,255,0.14)" />
        <path d="M22 40h36" stroke="#12161c" strokeWidth="3" strokeLinecap="round" />
        <rect x="36" y="60" width="8" height="5" rx="1.5" fill="#c8f560" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 80 100" aria-hidden="true">
      <defs>
        <linearGradient id="pick-sd-label" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e7b84a" />
          <stop offset="1" stopColor="#c0392b" />
        </linearGradient>
      </defs>
      <path d="M18 6h34l12 12v76H18z" fill="#1d1f22" stroke="rgba(255,255,255,0.2)" />
      {[22, 28, 34, 40, 46].map((x) => (
        <rect key={x} x={x} y="10" width="3.5" height="11" rx="1" fill="#d9b25a" />
      ))}
      <rect x="15" y="30" width="3" height="12" rx="1" fill="#9aa0a6" />
      <rect x="18" y="44" width="46" height="34" fill="url(#pick-sd-label)" />
      <text x="41" y="63" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        128GB
      </text>
      <text x="41" y="73" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="rgba(255,255,255,0.85)" fontFamily="system-ui, sans-serif">
        PRO · V30
      </text>
    </svg>
  )
}
