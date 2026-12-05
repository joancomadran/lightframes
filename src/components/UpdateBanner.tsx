import { useEffect, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { startUpdateWatch } from '../lib/appUpdate'

/** A newer deploy is on this origin. Does not block the editor. */
export function UpdateBanner() {
  const { copy } = useEditorLang()
  const [open, setOpen] = useState(false)

  useEffect(() => startUpdateWatch(() => setOpen(true)), [])

  if (!open) return null
  return (
    <div className="update-banner" role="status">
      <span>{copy.update.message}</span>
      <button type="button" className="btn btn--sm btn--accent" onClick={() => window.location.reload()}>
        {copy.update.reload}
      </button>
    </div>
  )
}
