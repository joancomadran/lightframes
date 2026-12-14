import { useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { getAiStatus, preloadModel, subscribeAi, type AiStatus } from '../lib/ai'
import { DEFAULT_LENS_BLUR, type LensBlur } from '../types/edits'
import { InfoTip } from './InfoTip'
import { ModelProblem } from './ModelProblem'
import { Slider } from './Slider'

type LensBlurPanelProps = {
  blur: LensBlur | undefined
  disabled?: boolean
  /** Without `commit`, the change joins the history step opened by onBegin (slider drags). */
  onChange: (blur: LensBlur | undefined, opts?: { commit?: boolean }) => void
  onBegin?: () => void
  onCommit?: () => void
  /** Whether a click on the photo sets the focus. */
  picking: boolean
  onPickingChange: (picking: boolean) => void
}

/** Either depth model's status: the worker picks one per device. */
function depthStatus(): AiStatus {
  const main = getAiStatus('depth')
  const lite = getAiStatus('depthLite')
  if (lite.phase === 'downloading' || lite.phase === 'error') return lite
  return main
}

/** Refocus after the shot: blur grows with distance in depth from the focus. */
export function LensBlurPanel({ blur, disabled, onChange, onBegin, onCommit, picking, onPickingChange }: LensBlurPanelProps) {
  const { t } = useEditorLang()
  const status = useSyncExternalStore(subscribeAi, depthStatus)
  const on = Boolean(blur && blur.amount > 0)
  const value = blur ?? DEFAULT_LENS_BLUR

  const turnOn = () => {
    preloadModel('depth')
    onChange({ ...DEFAULT_LENS_BLUR }, { commit: true })
    onPickingChange(true)
  }

  return (
    <section className="panel" aria-label={t('Lens blur')}>
      <div className="adjust-group__header heal-header">
        <div className="heading-tip">
          <h3 className="adjust-group__title">{t('Lens blur')}</h3>
          <InfoTip label={t('About lens blur')}>
            {t(
              'Refocus after the shot. A depth model works out how far away each part of the photo is: what is at the focus distance stays sharp and the rest blurs more the further it is, like a wide-open lens. Runs on your device; your photo is never uploaded. Uses',
            )}{' '}
            <a href="https://github.com/DepthAnything/Depth-Anything-V2" target="_blank" rel="noreferrer">
              Depth Anything V2
            </a>{' '}
            (Apache-2.0).
          </InfoTip>
        </div>
        {on && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={disabled}
            onClick={() => {
              onPickingChange(false)
              onChange(undefined, { commit: true })
            }}
          >
            {t('Remove')}
          </button>
        )}
      </div>

      {!on ? (
        <>
          <p className="field-hint">{t('Blur the background or foreground by depth, then tap what should stay sharp.')}</p>
          <button type="button" className="btn btn--sm lens-blur__add" disabled={disabled} onClick={turnOn}>
            {t('Add lens blur')}
          </button>
        </>
      ) : (
        <>
          <Slider
            label={t('Amount')}
            value={value.amount}
            min={0}
            max={100}
            step={1}
            defaultValue={DEFAULT_LENS_BLUR.amount}
            disabled={disabled}
            onChange={(amount, opts) => onChange({ ...value, amount: Math.max(1, amount) }, opts)}
            onBegin={onBegin}
            onCommit={onCommit}
          />
          <Slider
            label={t('Focus range')}
            value={value.range}
            min={0}
            max={100}
            step={1}
            defaultValue={DEFAULT_LENS_BLUR.range}
            disabled={disabled}
            onChange={(range, opts) => onChange({ ...value, range }, opts)}
            onBegin={onBegin}
            onCommit={onCommit}
          />
          <div className="field-row">
            <span>{t('Focus')}</span>
            <span className="btn-group">
              {value.focus && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={disabled}
                  title={t('Focus on the nearest things again')}
                  onClick={() => onChange({ amount: value.amount, range: value.range }, { commit: true })}
                >
                  {t('Auto')}
                </button>
              )}
              <button
                type="button"
                className={picking ? 'btn btn--ghost btn--sm btn--on heal-toggle' : 'btn btn--ghost btn--sm heal-toggle'}
                disabled={disabled}
                aria-pressed={picking}
                onClick={() => onPickingChange(!picking)}
              >
                {t('Pick on photo')}
              </button>
            </span>
          </div>
          <p className="field-hint">
            {picking
              ? t('Tap the photo where it should be sharp.')
              : value.focus
                ? t('Focus set on the photo.')
                : t('Focused on the nearest things in the photo.')}
          </p>
        </>
      )}

      {on && status.phase === 'error' && <ModelProblem model="depth" />}
      {on && (status.phase === 'downloading' || status.phase === 'working') && (
        <p className="field-hint heal-status" role="status">
          {status.phase === 'downloading'
            ? t('Downloading the depth model (once)… {pct}%').replace('{pct}', String(Math.round(status.progress * 100)))
            : t('Estimating depth…')}
        </p>
      )}
    </section>
  )
}
