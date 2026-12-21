import { useState, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { DENOISE_DOWNLOAD_MB, getDenoiseCrash } from '../lib/denoise'
import {
  getDenoisePreview,
  runDenoisePreview,
  setDenoisePreviewStrength,
  subscribeDenoisePreview,
} from '../lib/denoisePreview'
import type { PhotoSession } from '../types/edits'
import { InfoTip } from './InfoTip'
import { openProDialog, usePro } from '../hooks/usePro'
import { Slider } from './Slider'
import { DenoiseMeter } from './DenoiseProgress'
import { useDenoiseProgress } from '../hooks/useDenoiseProgress'

type DenoisePanelProps = {
  photo: PhotoSession | null
  disabled?: boolean
  /** Open the export dialog with noise reduction on at this strength. */
  onExport: (strength: number) => void
}

/**
 * AI noise reduction, in the Detail section. Apply runs it on the whole photo, shown on the canvas
 * over it (DenoiseOverlay); from then on it stays on through edits and the strength goes from 0 to
 * 100. The bottom bar's Before / After compares it. Anyone can try it on the photo; exporting with
 * it is Creator. Every explanation lives in the "i" tooltip; the card only shows progress while it
 * runs, and errors.
 */
export function DenoisePanel({ photo, disabled, onExport }: DenoisePanelProps) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const pro = usePro()
  const previewState = useSyncExternalStore(subscribeDenoisePreview, getDenoisePreview, getDenoisePreview)
  const [crash] = useState(getDenoiseCrash)
  const { busy, failed, strength } = previewState
  const progress = useDenoiseProgress()

  const applied = Boolean(photo && previewState.applied === photo.id)
  // A failed run is applied again with the button; until then there is no slider to move.
  const tuning = applied && !failed

  return (
    <section className="adjust-group denoise-card" aria-label={text.title}>
      <div className="adjust-group__header">
        <div className="heading-tip">
          <h3 className="adjust-group__title creator-text">{text.title}</h3>
          <span className="beta-badge" title={text.betaNote}>
            {text.beta}
          </span>
          <InfoTip label={text.about}>
            {[text.text, tuning ? text.onPhoto : text.applyHint, !pro && text.creatorExport, text.hint(DENOISE_DOWNLOAD_MB)]
              .filter(Boolean)
              .map((line) => (
                <span key={String(line)} className="info-tip__line">
                  {line}
                </span>
              ))}
          </InfoTip>
        </div>
      </div>

      {tuning && (
        <div className="denoise-card__strength">
          <Slider
            label={text.strength}
            value={Math.round(strength * 100)}
            min={0}
            max={100}
            step={5}
            format={(v) => `${v}%`}
            onChange={(v) => setDenoisePreviewStrength(v / 100)}
          />
        </div>
      )}
      {crash && !applied && !busy && !failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {text.crashed(crash.switchedToCpu)}
        </p>
      )}
      {busy && (
        <div className="denoise-card__progress">
          <DenoiseMeter fraction={progress.fraction} />
          <span className="field-hint">{progress.label}</span>
        </div>
      )}
      {failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {failed === 'download' ? text.downloadFailed : text.failed}
        </p>
      )}

      <div className="upscale-card__actions">
        {!tuning && (
          <button
            type="button"
            className="btn btn--sm"
            disabled={disabled || !photo || busy}
            onClick={() => {
              if (photo) void runDenoisePreview(photo)
            }}
          >
            {text.apply}
          </button>
        )}
        <button
          type="button"
          className="btn btn--sm btn--accent"
          disabled={disabled || !photo || (tuning && strength <= 0)}
          aria-label={pro ? undefined : `${text.exportButton}, ${copy.pro.badge}`}
          onClick={() => (pro ? onExport(strength) : openProDialog('denoiseExport'))}
        >
          {text.exportButton}
          {!pro && (
            <span className="creator-mark" aria-hidden="true">
              ✦
            </span>
          )}
        </button>
      </div>
    </section>
  )
}
