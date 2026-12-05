import { useEffect, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackSavedNoticeShown } from '../lib/analytics'
import {
  dismissSavedNotice,
  markSavedNoticeShown,
  readClientEvictionRisk,
  savedNoticeClosed,
  savedNoticeSnapshot,
  subscribeSavedNotice,
} from '../lib/savedWork'
import { QuietBoundary } from './QuietBoundary'

let tracked = false

function SavedNoticeView({ hold }: { hold: boolean }) {
  const { copy } = useEditorLang()
  const notice = useSyncExternalStore(subscribeSavedNotice, savedNoticeSnapshot, savedNoticeClosed)
  const evict = notice.open && !hold ? readClientEvictionRisk() : false

  useEffect(() => {
    if (!notice.open || hold || tracked) return
    tracked = true
    markSavedNoticeShown()
    trackSavedNoticeShown()
  }, [notice.open, hold])

  if (!notice.open || hold) return null

  return (
    <div className="saved-notice" role="status">
      <p>
        {notice.photos ? copy.saved.noticePhotos : copy.saved.notice}
        {evict ? <span className="saved-notice__extra">{copy.saved.noticeSafari}</span> : null}
      </p>
      <button type="button" className="saved-notice__close" aria-label={copy.saved.dismiss} onClick={() => dismissSavedNotice()}>
        ×
      </button>
    </div>
  )
}

/** One-time line after the first preset or session save. Failure removes only this line. */
export function SavedNotice({ hold = false }: { hold?: boolean }) {
  return (
    <QuietBoundary>
      <SavedNoticeView hold={hold} />
    </QuietBoundary>
  )
}
