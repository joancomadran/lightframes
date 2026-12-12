import { useEffect, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { APP_VERSION, reloadForUpdate, startUpdateWatch, type RemoteBuild } from '../lib/appUpdate'

/** Longest Reload waits for the session to be written before it navigates anyway. */
const SAVE_WAIT_MS = 3000

type UpdateBannerProps = {
  /** Writes unsaved work, so the reloaded page reopens exactly where the person was. */
  onBeforeReload?: () => Promise<void>
}

/** A newer deploy is on this origin. Does not block the editor. */
export function UpdateBanner({ onBeforeReload }: UpdateBannerProps) {
  const { copy } = useEditorLang()
  const [remote, setRemote] = useState<RemoteBuild | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => startUpdateWatch(setRemote), [])

  if (!remote) return null
  // Older deploys have no readable version, and a redeploy of the same commit reads the same.
  const showVersions = remote.version !== null && remote.version !== APP_VERSION

  const reload = async () => {
    if (saving) return
    setSaving(true)
    await Promise.race([
      onBeforeReload?.().catch(() => {}),
      new Promise((resolve) => window.setTimeout(resolve, SAVE_WAIT_MS)),
    ])
    reloadForUpdate(remote.id)
  }

  return (
    <div className="update-banner" role="status">
      <div className="update-banner__text">
        <span className="update-banner__title">{copy.update.message}</span>
        {showVersions && (
          <span className="update-banner__versions">
            <span className="sr-only">{copy.update.versions(APP_VERSION, remote.version!)}</span>
            <span aria-hidden="true">
              <span className="update-banner__from">{APP_VERSION}</span>
              {' → '}
              <span className="update-banner__to">{remote.version}</span>
            </span>
          </span>
        )}
      </div>
      <button type="button" className="btn btn--sm btn--accent" disabled={saving} onClick={() => void reload()}>
        {saving ? copy.update.reloading : copy.update.reload}
      </button>
    </div>
  )
}
