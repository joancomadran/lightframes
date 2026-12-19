import type { ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { DEFAULT_EDITS, EDIT_SLIDERS, type BasicEditKey, type EditParams } from '../types/edits'
import { Section, Sections } from './PanelSections'
import { Slider } from './Slider'

type EditChange = (patch: Partial<EditParams>, opts?: { commit?: boolean }) => void

type AdjustmentsPanelProps = {
  edits: EditParams
  disabled?: boolean
  pickingWhiteBalance: boolean
  onChange: EditChange
  onReset: () => void
  onAutoTone: () => void
  onAutoWhiteBalance: () => void
  onTogglePicker: () => void
  onBegin?: () => void
  onCommit?: () => void
  /** Extra cards under the detail sliders (AI noise reduction). */
  detailExtra?: ReactNode
}

/** Gradient tracks that hint at what a slider does; others get a neutral track. */
const SLIDER_TRACKS: Partial<Record<BasicEditKey, string>> = {
  temperature: 'linear-gradient(90deg, #4a7fd4, #b9b9b0, #e6b84a)',
  tint: 'linear-gradient(90deg, #4caf6a, #b9b9b0, #d45aa8)',
  vibrance: 'linear-gradient(90deg, #7d827e, #6fa4d8)',
  saturation: 'linear-gradient(90deg, #7d827e, #e25555, #e6c84a, #4caf6a, #4a7fd4)',
  dehaze: 'linear-gradient(90deg, #c9ccd0, #7d827e, #3d5d7a)',
  vignette: 'linear-gradient(90deg, #111, #7d827e, #f2f2ee)',
}

const LIGHT: BasicEditKey[] = ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks']
const COLOR: BasicEditKey[] = ['temperature', 'tint', 'vibrance', 'saturation']
const PRESENCE: BasicEditKey[] = ['texture', 'clarity', 'dehaze']
const DETAIL: BasicEditKey[] = ['sharpening', 'noiseReduction', 'colorNoiseReduction']

type SliderGroupProps = {
  keys: BasicEditKey[]
  edits: EditParams
  disabled?: boolean
  onChange: EditChange
  onBegin?: () => void
  onCommit?: () => void
}

/** A run of basic sliders, looked up in EDIT_SLIDERS. Shared by Adjust and Effects. */
export function SliderGroup({ keys, edits, disabled, onChange, onBegin, onCommit }: SliderGroupProps) {
  const { t } = useEditorLang()
  return (
    <>
      {keys.map((key) => {
        const slider = EDIT_SLIDERS.find((s) => s.key === key)
        if (!slider) return null
        return (
          <Slider
            key={key}
            label={t(slider.label)}
            value={edits[key]}
            min={slider.min}
            max={slider.max}
            step={slider.step}
            defaultValue={DEFAULT_EDITS[key]}
            track={SLIDER_TRACKS[key]}
            disabled={disabled}
            onChange={(value, opts) => onChange({ [key]: value } as Partial<EditParams>, opts)}
            onBegin={onBegin}
            onCommit={onCommit}
          />
        )
      })}
    </>
  )
}

export function AdjustmentsPanel({
  edits,
  disabled,
  pickingWhiteBalance,
  onChange,
  onReset,
  onAutoTone,
  onAutoWhiteBalance,
  onTogglePicker,
  onBegin,
  onCommit,
  detailExtra,
}: AdjustmentsPanelProps) {
  const { copy, t } = useEditorLang()
  const sliderProps = { edits, disabled, onChange, onBegin, onCommit }
  const tabs = copy.panels.sections
  const edited = (keys: BasicEditKey[]) => keys.some((key) => edits[key] !== DEFAULT_EDITS[key])
  return (
    <section className="panel" aria-label={copy.panels.adjustments}>
      <Sections name="adjust" label={tabs.tablist}>
      <Section id="light" label={tabs.light} dot={edited(LIGHT)}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{copy.panels.light}</h3>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onAutoTone}
              disabled={disabled}
              title={t('Set exposure, contrast and tone from the histogram')}
            >
              {t('Auto')}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onReset}
              disabled={disabled}
              title={copy.panels.resetAllTitle}
            >
              {copy.panels.resetAll}
            </button>
          </div>
        </div>
        <SliderGroup keys={LIGHT} {...sliderProps} />
      </div>
      </Section>

      <Section id="color" label={tabs.color} dot={edited(COLOR)}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{copy.panels.color}</h3>
          <div className="btn-group">
            <button
              type="button"
              className={pickingWhiteBalance ? 'btn btn--sm btn--accent btn--icon' : 'btn btn--ghost btn--sm btn--icon'}
              onClick={onTogglePicker}
              disabled={disabled}
              aria-pressed={pickingWhiteBalance}
              title={t('White balance picker (W): click something neutral')}
              aria-label={t('White balance picker')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m14.5 5.5 4 4M4 20l1-4 9.5-9.5 3 3L8 19l-4 1Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="m16 4 1.5-1.5a2.1 2.1 0 0 1 3 3L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onAutoWhiteBalance}
              disabled={disabled}
              title={t('Neutralise the overall colour cast')}
            >
              {t('Auto')}
            </button>
          </div>
        </div>
        <SliderGroup keys={COLOR} {...sliderProps} />
      </div>
      </Section>

      <Section id="presence" label={tabs.presence} dot={edited(PRESENCE)}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{copy.panels.presence}</h3>
        </div>
        <SliderGroup keys={PRESENCE} {...sliderProps} />
      </div>
      </Section>

      <Section id="detail" label={tabs.detail} dot={edited(DETAIL)}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{copy.panels.detail}</h3>
        </div>
        <SliderGroup keys={DETAIL} {...sliderProps} />
        <p className="field-hint">{t('Sharpening and noise reduction are easiest to judge at 100% zoom.')}</p>
      </div>
      {detailExtra}
      </Section>
      </Sections>
    </section>
  )
}
