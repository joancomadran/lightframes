import { useEffect, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { reloadForUpdate, startUpdateWatch } from '../lib/appUpdate'

/** A newer deploy is on this origin. Does not block the editor. */
export function UpdateBanner() {
  const { copy } = useEditorLang()
  const [remoteId, setRemoteId] = useState<string | null>(null)

  useEffect(() => startUpdateWatch(setRemoteId), [])

  if (!remoteId) return null
  return (
    <div className="update-banner" role="status">
      <span>{copy.update.message}</span>
      <button type="button" className="btn btn--sm btn--accent" onClick={() => reloadForUpdate(remoteId)}>
        {copy.update.reload}
      </button>
    </div>
  )
}
