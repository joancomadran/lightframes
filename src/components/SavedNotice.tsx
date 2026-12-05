import { useEffect, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackSavedNoticeShown } from '../lib/analytics'
import {
  dismissSavedNotice,
  markSavedNoticeShown,
  readClientEvictionRisk,
  savedNoticeSnapshot,
  subscribeSavedNotice,
} from '../lib/savedWork'
import { QuietBoundary } from './QuietBoundary'

let tracked = false

function SavedNoticeView() {
  const { copy } = useEditorLang()
  const open = useSyncExternalStore(subscribeSavedNotice, savedNoticeSnapshot, () => false)
  const evict = open ? readClientEvictionRisk() : false

  useEffect(() => {
    if (!open || tracked) return
    tracked = true
    markSavedNoticeShown()
    trackSavedNoticeShown()
  }, [open])

  if (!open) return null

  return (
    <div className="saved-notice" role="status">
      <p>
        {copy.saved.notice}
        {evict ? <span className="saved-notice__extra">{copy.saved.noticeSafari}</span> : null}
      </p>
      <button type="button" className="saved-notice__close" aria-label={copy.saved.dismiss} onClick={() => dismissSavedNotice()}>
        ×
      </button>
    </div>
  )
}

/** One-time line after the first preset or session save. Failure removes only this line. */
export function SavedNotice() {
  return (
    <QuietBoundary>
      <SavedNoticeView />
    </QuietBoundary>
  )
}
