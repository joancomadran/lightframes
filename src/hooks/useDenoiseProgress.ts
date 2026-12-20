import { useSyncExternalStore } from 'react'
import { DENOISE_DOWNLOAD_MB, getDenoiseStatus, subscribeDenoise } from '../lib/denoise'
import { useEditorLang } from './useEditorLang'

export type DenoiseProgress = {
  label: string
  /** A second line, for the first download. */
  note: string | null
  /** 0–1, or null while there is nothing to count yet. */
  fraction: number | null
}

/** What a running noise reduction is doing, for the loader on the photo and in the panel. */
export function useDenoiseProgress(): DenoiseProgress {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const status = useSyncExternalStore(subscribeDenoise, getDenoiseStatus, getDenoiseStatus)
  if (status.phase === 'downloading') {
    return {
      label: text.downloading(Math.round(status.progress * DENOISE_DOWNLOAD_MB), DENOISE_DOWNLOAD_MB),
      note: text.downloadOnce,
      fraction: status.progress,
    }
  }
  if (status.phase === 'working') {
    return {
      label: text.working(Math.round(status.progress * 100)),
      note: null,
      fraction: status.progress,
    }
  }
  return { label: text.preparing, note: null, fraction: null }
}
