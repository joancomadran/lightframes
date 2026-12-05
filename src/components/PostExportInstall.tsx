import { useEffect, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { trackInstallPromptDismissed, trackInstallPromptShown } from '../lib/analytics'
import {
  dismissInstallNudge,
  installNudgeSnapshot,
  shouldOfferInstallNow,
  subscribeInstallNudge,
} from '../lib/savedWork'
import { QuietBoundary } from './QuietBoundary'

const shownSurfaces = new Set<string>()

function PostExportInstallView() {
  const { copy } = useEditorLang()
  const { state, install } = useInstallPrompt()
  const nudge = useSyncExternalStore(subscribeInstallNudge, installNudgeSnapshot, () => ({ exports: 0 }))
  const surface = state.kind === 'prompt' ? 'chromium' : state.kind === 'manual' && state.platform === 'ios' ? 'ios' : 'none'
  const show = shouldOfferInstallNow(nudge, {
    supported: surface !== 'none',
    standalone: false,
  })

  useEffect(() => {
    if (!show || shownSurfaces.has(surface)) return
    shownSurfaces.add(surface)
    trackInstallPromptShown('post_export')
  }, [show, surface])

  if (!show) return null

  const later = () => {
    dismissInstallNudge()
    trackInstallPromptDismissed('post_export')
  }

  return (
    <section className="quiet-card post-export-install" aria-label={copy.saved.installTitle}>
      <div className="quiet-card__body">
        <p className="quiet-card__title">{copy.saved.installTitle}</p>
        <p className="quiet-card__meta">
          {surface === 'ios' ? (
            <>
              <svg className="quiet-card__share" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 16V4m0 0 4 4M12 4 8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {copy.saved.installIos}
            </>
          ) : (
            copy.saved.installBody
          )}
        </p>
        <div className="quiet-card__actions">
          {surface === 'chromium' && (
            <button
              type="button"
              className="btn btn--accent btn--sm"
              onClick={() => {
                void install('post_export').then((outcome) => {
                  if (outcome === 'accepted' || outcome === 'dismissed') dismissInstallNudge()
                })
              }}
            >
              {copy.saved.installAction}
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={later}>
            {copy.saved.installLater}
          </button>
        </div>
      </div>
    </section>
  )
}

/** After the second export, where the browser can install. A failure removes only this card. */
export function PostExportInstall() {
  return (
    <QuietBoundary>
      <PostExportInstallView />
    </QuietBoundary>
  )
}
