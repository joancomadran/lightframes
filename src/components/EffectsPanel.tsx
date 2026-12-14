import { useEditorLang } from '../hooks/useEditorLang'
import { DEFAULT_EDITS, type BasicEditKey, type EditParams } from '../types/edits'
import { SliderGroup } from './AdjustmentsPanel'
import { Section, Sections } from './PanelSections'

type EffectsPanelProps = {
  edits: EditParams
  disabled?: boolean
  onChange: (patch: Partial<EditParams>, opts?: { commit?: boolean }) => void
  onBegin?: () => void
  onCommit?: () => void
}

const GROUPS: { id: 'vignette' | 'grain' | 'detail'; keys: BasicEditKey[] }[] = [
  { id: 'vignette', keys: ['vignette', 'vignetteMidpoint'] },
  { id: 'grain', keys: ['grain', 'grainSize'] },
  { id: 'detail', keys: ['sharpening', 'noiseReduction', 'colorNoiseReduction'] },
]

export function EffectsPanel(props: EffectsPanelProps) {
  const { copy, t } = useEditorLang()
  return (
    <section className="panel" aria-label={copy.panels.effects}>
      <Sections name="effects" label={copy.panels.sections.tablist}>
        {GROUPS.map((group) => (
          <Section
            key={group.id}
            id={group.id}
            label={copy.panels.sections[group.id]}
            dot={group.keys.some((key) => props.edits[key] !== DEFAULT_EDITS[key])}
          >
            <div className="adjust-group">
              <div className="adjust-group__header">
                <h3 className="adjust-group__title">{copy.panels[group.id]}</h3>
              </div>
              <SliderGroup keys={group.keys} {...props} />
            </div>
            {group.id === 'detail' && (
              <p className="field-hint">{t('Sharpening and noise reduction are easiest to judge at 100% zoom.')}</p>
            )}
          </Section>
        ))}
      </Sections>
    </section>
  )
}
