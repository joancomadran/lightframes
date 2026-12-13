import { useEditorLang } from '../hooks/useEditorLang'
import {
  createDefaultLens,
  createDefaultTransform,
  type EditParams,
  type LensCorrection,
  type PerspectiveTransform,
  type UprightMode,
  isNeutralLens,
} from '../types/edits'
import { Section, Sections } from './PanelSections'
import { Slider } from './Slider'

type GeometryPanelProps = {
  edits: EditParams
  disabled?: boolean
  /** Upright mode being worked out, so its button can show it is busy. */
  uprightBusy?: UprightMode | null
  caBusy?: boolean
  onChange: (patch: Partial<EditParams>, opts?: { commit?: boolean }) => void
  onUpright: (mode: UprightMode) => void
  onAutoChromaticAberration: () => void
  onBegin?: () => void
  onCommit?: () => void
}

const UPRIGHT_MODES: UprightMode[] = ['off', 'auto', 'level', 'vertical', 'full']

type LensKey = keyof LensCorrection
type TransformKey = 'vertical' | 'horizontal' | 'rotate' | 'aspect' | 'scale' | 'offsetX' | 'offsetY'

type TransformSlider = { key: TransformKey; min: number; max: number; step: number }

/** Perspective first, then framing: on phones they are two tabs. */
const PERSPECTIVE_SLIDERS: TransformSlider[] = [
  { key: 'vertical', min: -100, max: 100, step: 1 },
  { key: 'horizontal', min: -100, max: 100, step: 1 },
  { key: 'rotate', min: -10, max: 10, step: 0.1 },
  { key: 'aspect', min: -100, max: 100, step: 1 },
]

const POSITION_SLIDERS: TransformSlider[] = [
  { key: 'scale', min: 50, max: 150, step: 1 },
  { key: 'offsetX', min: -100, max: 100, step: 1 },
  { key: 'offsetY', min: -100, max: 100, step: 1 },
]

export function GeometryPanel({
  edits,
  disabled,
  uprightBusy = null,
  caBusy = false,
  onChange,
  onUpright,
  onAutoChromaticAberration,
  onBegin,
  onCommit,
}: GeometryPanelProps) {
  const { copy, t } = useEditorLang()
  const g = copy.geometry
  const lens = edits.lens ?? createDefaultLens()
  const transform = edits.transform ?? createDefaultTransform()
  const defaults = createDefaultTransform()

  const setLens = (key: LensKey, value: number, opts?: { commit?: boolean }) =>
    onChange({ lens: { ...lens, [key]: value } }, opts)
  const setTransform = (patch: Partial<PerspectiveTransform>, opts?: { commit?: boolean }) =>
    onChange({ transform: { ...transform, ...patch } }, opts)

  const tabs = copy.panels.sections
  const transformEdited = (sliders: TransformSlider[]) => sliders.some((s) => transform[s.key] !== defaults[s.key])

  const transformSlider = (s: TransformSlider) => (
    <Slider
      key={s.key}
      label={g.sliders[s.key]}
      value={transform[s.key]}
      min={s.min}
      max={s.max}
      step={s.step}
      defaultValue={defaults[s.key]}
      disabled={disabled}
      format={s.key === 'rotate' ? (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°` : undefined}
      onChange={(v, opts) => setTransform({ [s.key]: v }, opts)}
      onBegin={onBegin}
      onCommit={onCommit}
    />
  )

  const lensSlider = (key: LensKey, label: string) => (
    <Slider
      key={key}
      label={label}
      value={lens[key]}
      min={-100}
      max={100}
      step={1}
      defaultValue={0}
      disabled={disabled}
      onChange={(v, opts) => setLens(key, v, opts)}
      onBegin={onBegin}
      onCommit={onCommit}
    />
  )

  return (
    <section className="panel" aria-label={g.title}>
      <Sections name="geometry" label={tabs.tablist}>
      <Section id="lens" label={tabs.lens} dot={!isNeutralLens(edits.lens)}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{g.lens}</h3>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={disabled || !edits.lens}
            onClick={() => onChange({ lens: undefined }, { commit: true })}
          >
            {g.reset}
          </button>
        </div>
        {lensSlider('distortion', g.distortion)}
        {lensSlider('vignetting', g.vignetting)}
        <div className="adjust-group__header geometry__subheader">
          <h4 className="adjust-group__title">{g.chromatic}</h4>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={disabled || caBusy}
            onClick={onAutoChromaticAberration}
            title={g.chromaticAutoTitle}
          >
            {caBusy ? g.working : t('Auto')}
          </button>
        </div>
        {lensSlider('caRed', g.caRed)}
        {lensSlider('caBlue', g.caBlue)}
      </div>
      </Section>

      <Section id="upright" label={tabs.upright} dot={transform.upright !== 'off'}>
      <div className="adjust-group">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{tabs.upright}</h3>
        </div>
        <div className="segmented segmented--grid geometry__upright" role="group" aria-label={tabs.upright}>
          {UPRIGHT_MODES.map((mode) => {
            const active = transform.upright === mode
            return (
              <button
                key={mode}
                type="button"
                className={active ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                aria-pressed={active}
                disabled={disabled || uprightBusy !== null}
                title={g.uprightTitle[mode]}
                onClick={() => onUpright(mode)}
              >
                {uprightBusy === mode ? '…' : g.upright[mode]}
              </button>
            )
          })}
        </div>
        <p className="field-hint">{g.uprightTitle[transform.upright]}</p>
      </div>
      </Section>

      <Section id="perspective" label={tabs.perspective} dot={transformEdited(PERSPECTIVE_SLIDERS)}>
      <div className="adjust-group adjust-group--transform">
        <div className="adjust-group__header">
          <h3 className="adjust-group__title">{g.transform}</h3>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={disabled || !edits.transform}
            onClick={() => onChange({ transform: undefined }, { commit: true })}
          >
            {g.reset}
          </button>
        </div>
        {PERSPECTIVE_SLIDERS.map(transformSlider)}
      </div>
      </Section>

      <Section id="position" label={tabs.position} dot={transformEdited(POSITION_SLIDERS)}>
      {/* Continues the Transform group above on larger screens. */}
      <div className="adjust-group adjust-group--continued">
        {POSITION_SLIDERS.map(transformSlider)}
        <label className="check">
          <input
            type="checkbox"
            checked={transform.constrain}
            disabled={disabled}
            onChange={(e) => setTransform({ constrain: e.target.checked }, { commit: true })}
          />
          <span>{g.constrain}</span>
        </label>
      </div>
      </Section>
      </Sections>
      <p className="field-hint geometry__hint">{g.hint}</p>
    </section>
  )
}
