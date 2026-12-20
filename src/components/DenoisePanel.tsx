import { useState, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { DENOISE_DOWNLOAD_MB, getDenoiseCrash } from '../lib/denoise'
import {
  currentDenoisePreview,
  getDenoisePreview,
  runDenoisePreview,
  setDenoisePreviewStrength,
  subscribeDenoisePreview,
} from '../lib/denoisePreview'
import { DEFAULT_DENOISE_STRENGTH } from '../lib/pro'
import type { PhotoSession } from '../types/edits'
import { InfoTip } from './InfoTip'
import { usePro } from '../hooks/usePro'
import { ProBadge } from './ProDialog'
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
 * AI noise reduction, in the Detail section: runs a preview on the whole photo, shown on the
 * canvas over it (DenoiseOverlay), then an export with
 * noise reduction on. Anyone can try the strength on the preview; exporting at another strength
 * than the standard one is Creator. Every explanation lives in the "i" tooltip; the card only shows
 * progress while it runs, and errors.
 */
export function DenoisePanel({ photo, disabled, onExport }: DenoisePanelProps) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const pro = usePro()
  const previewState = useSyncExternalStore(subscribeDenoisePreview, getDenoisePreview, getDenoisePreview)
  const [crash] = useState(getDenoiseCrash)
  const { busy, failed, strength } = previewState
  const progress = useDenoiseProgress()

  const shown = currentDenoisePreview(previewState, photo)
  const effective = pro ? strength : DEFAULT_DENOISE_STRENGTH
  const exportsAtStandard = !pro && Math.abs(strength - DEFAULT_DENOISE_STRENGTH) > 0.001

  return (
    <section className="adjust-group denoise-card" aria-label={text.title}>
      <div className="adjust-group__header">
        <div className="heading-tip">
          <h3 className="adjust-group__title creator-text">{text.title}</h3>
          <span className="beta-badge" title={text.betaNote}>
            {text.beta}
          </span>
          <InfoTip label={text.about}>
            {[
              text.text,
              shown ? text.onPhoto : text.previewHint,
              exportsAtStandard && text.tryStrength(Math.round(DEFAULT_DENOISE_STRENGTH * 100)),
              text.hint(DENOISE_DOWNLOAD_MB),
            ]
              .filter(Boolean)
              .map((line) => (
                <span key={String(line)} className="info-tip__line">
                  {line}
                </span>
              ))}
          </InfoTip>
        </div>
      </div>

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
      {crash && !shown && !busy && !failed && (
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
        <button
          type="button"
          className="btn btn--sm"
          disabled={disabled || !photo || busy}
          onClick={() => {
            if (photo) void runDenoisePreview(photo)
          }}
        >
          {shown ? text.previewAgain : text.preview}
        </button>
        <button type="button" className="btn btn--sm btn--accent" disabled={disabled || !photo} onClick={() => onExport(effective)}>
          {text.exportButton}
        </button>
      </div>
    </section>
  )
}
