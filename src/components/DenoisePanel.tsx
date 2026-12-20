import { useState, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { DENOISE_DOWNLOAD_MB, getDenoiseCrash, getDenoiseStatus, subscribeDenoise } from '../lib/denoise'
import {
  currentDenoisePreview,
  getDenoisePreview,
  runDenoisePreview,
  setDenoisePreviewStrength,
  subscribeDenoisePreview,
} from '../lib/denoisePreview'
import { DEFAULT_DENOISE_STRENGTH, FREE_DENOISE_EDGE } from '../lib/pro'
import type { PhotoSession } from '../types/edits'
import { InfoTip } from './InfoTip'
import { usePro } from '../hooks/usePro'
import { ProBadge } from './ProDialog'
import { Slider } from './Slider'

type DenoisePanelProps = {
  photo: PhotoSession | null
  disabled?: boolean
  /** Open the export dialog with noise reduction on at this strength. */
  onExport: (strength: number) => void
}

/**
 * AI noise reduction, in the Detail section: runs a preview on a crop of the photo, shown on the
 * canvas over the spot it came from (DenoiseOverlay, which also moves it), then an export with
 * noise reduction on. Anyone can try the strength on the preview; exporting at another strength
 * than the standard one is Pro.
 */
export function DenoisePanel({ photo, disabled, onExport }: DenoisePanelProps) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const pro = usePro()
  const status = useSyncExternalStore(subscribeDenoise, getDenoiseStatus, getDenoiseStatus)
  const previewState = useSyncExternalStore(subscribeDenoisePreview, getDenoisePreview, getDenoisePreview)
  const [crash] = useState(getDenoiseCrash)
  const { busy, failed, strength } = previewState

  const shown = currentDenoisePreview(previewState, photo)
  const effective = pro ? strength : DEFAULT_DENOISE_STRENGTH
  const exportsAtStandard = !pro && Math.abs(strength - DEFAULT_DENOISE_STRENGTH) > 0.001

  const progress =
    busy && status.phase === 'downloading'
      ? text.downloading(Math.round(status.progress * 100))
      : busy && status.phase === 'working'
        ? text.working(Math.round(status.progress * 100))
        : null

  return (
    <section className="adjust-group denoise-card" aria-label={text.title}>
      <div className="adjust-group__header">
        <div className="heading-tip">
          <h3 className="adjust-group__title">{text.title}</h3>
          <InfoTip label={text.about}>{text.text}</InfoTip>
        </div>
        {!pro && <ProBadge source="panel" />}
      </div>

      {shown && (
        <p className="field-hint">
          {text.onPhoto} {text.moveSquare}
        </p>
      )}

      {shown && (
        <div className="denoise-card__strength">
          <Slider
            label={text.strength}
            value={Math.round(strength * 100)}
            min={10}
            max={100}
            step={5}
            format={(v) => `${v}%`}
            onChange={(v) => setDenoisePreviewStrength(v / 100)}
          />
          {!pro && <ProBadge source="strength" />}
        </div>
      )}
      {shown && exportsAtStandard && (
        <p className="field-hint">{text.tryStrength(Math.round(DEFAULT_DENOISE_STRENGTH * 100))}</p>
      )}

      {progress && (
        <p className="field-hint" role="status">
          {progress}
        </p>
      )}
      {crash && !shown && !busy && !failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {text.crashed(crash.switchedToCpu)}
        </p>
      )}
      {failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {text.failed}
        </p>
      )}
      {!shown && !busy && <p className="field-hint">{text.previewHint}</p>}

      <div className="upscale-card__actions">
        <button
          type="button"
          className="btn btn--sm"
          disabled={disabled || !photo || busy}
          onClick={() => {
            if (!photo) return
            // Again: the same spot as last time on this photo, even after an edit.
            const last = previewState.preview?.photoId === photo.id ? previewState.preview : null
            void runDenoisePreview(photo, last ? { x: last.x + last.width / 2, y: last.y + last.height / 2 } : undefined)
          }}
        >
          {shown ? text.previewAgain : text.preview}
        </button>
        <button type="button" className="btn btn--sm btn--accent" disabled={disabled || !photo} onClick={() => onExport(effective)}>
          {text.exportButton}
        </button>
      </div>
      {!pro && <p className="field-hint">{text.freeSize(FREE_DENOISE_EDGE)}</p>}
      {!shown && <p className="field-hint">{text.hint(DENOISE_DOWNLOAD_MB)}</p>}
    </section>
  )
}
