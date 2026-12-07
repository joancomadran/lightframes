import { useEffect, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackCreatorCtaClick } from '../lib/analytics'
import { subscribeStarNudge } from '../lib/starNudge'
import { QuietBoundary } from './QuietBoundary'

const STORAGE_KEY = 'lightframes:creator-hint'
let sessionDismissed = false

function dismissed(): boolean {
  if (sessionDismissed) return true
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dismissed'
  } catch {
    return false
  }
}

function rememberDismissed(): void {
  sessionDismissed = true
  try {
    localStorage.setItem(STORAGE_KEY, 'dismissed')
  } catch {
    // Private mode can block storage. The hint stays hidden for this page.
  }
}

function CreatorHintView() {
  const { lang, copy } = useEditorLang()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      return subscribeStarNudge(() => {
        try {
          if (!dismissed()) setVisible(true)
        } catch {
          setVisible(false)
        }
      })
    } catch {
      return undefined
    }
  }, [])

  if (!visible) return null

  const href = lang === 'es' ? '/es/creator?source=export' : '/creator?source=export'

  return (
    <p className="creator-hint">
      <a
        href={href}
        onClick={() => {
          try {
            trackCreatorCtaClick('export')
          } catch {
            // The link still navigates if analytics throws.
          }
        }}
      >
        {copy.creator.hint}
      </a>
      <button type="button" aria-label={copy.creator.dismiss} onClick={() => {
        rememberDismissed()
        setVisible(false)
      }}>
        ×
      </button>
    </p>
  )
}

/** A small link after a successful export. Dismissing it hides it for later exports. */
export function CreatorHint() {
  return (
    <QuietBoundary>
      <CreatorHintView />
    </QuietBoundary>
  )
}
