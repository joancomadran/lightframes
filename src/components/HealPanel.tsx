import { InfoTip } from './InfoTip'
import { useEffect, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { getAiStatus, preloadModel, subscribeAi, type AiStatus } from '../lib/ai'
import { ModelProblem } from './ModelProblem'
import type { HealMode, HealSpot } from '../types/edits'
import type { HealTool } from './HealOverlay'
import { Slider } from './Slider'

type HealPanelProps = {
  spots: HealSpot[]
  disabled?: boolean
  selectedId: string | null
  tool: HealTool
  showOutlines: boolean
  onToggleOutlines: () => void
  onToolChange: (tool: HealTool) => void
  onSelect: (id: string | null) => void
  onUpdate: (id: string, patch: Partial<HealSpot>, opts?: { commit?: boolean }) => void
  onRemove: (id: string) => void
  onClear: () => void
  onNewSource: (id: string) => void
  /** The size slider moved: show the brush size on the photo for a moment. */
  onSizePreview: () => void
  onBegin?: () => void
  onCommit?: () => void
}

const MODES: { id: HealMode; label: string; hint: string }[] = [
  { id: 'heal', label: 'Heal', hint: 'Blend the fix into its surroundings' },
  { id: 'clone', label: 'Clone', hint: 'Copy the source exactly' },
  { id: 'remove', label: 'Remove', hint: 'AI fill, best for objects. Runs on your device' },
]

function statusText(status: AiStatus, t: (text: string) => string): string | null {
  if (status.phase === 'downloading') {
    return t('Downloading the removal model (28 MB, once)… {pct}%').replace(
      '{pct}',
      String(Math.round(status.progress * 100)),
    )
  }
  if (status.phase === 'working') return t('Removing…')
  return null
}

export function HealPanel({
  spots,
  disabled,
  selectedId,
  tool,
  showOutlines,
  onToggleOutlines,
  onToolChange,
  onSelect,
  onUpdate,
  onRemove,
  onClear,
  onNewSource,
  onSizePreview,
  onBegin,
  onCommit,
}: HealPanelProps) {
  const { copy, t } = useEditorLang()
  const selected = spots.find((s) => s.id === selectedId) ?? null
  const inpaint = useSyncExternalStore(subscribeAi, () => getAiStatus('inpaint'))
  const inpaintText = statusText(inpaint, t)
  // The sliders show (and edit) the selected spot; new spots use the same settings.
  const shown = selected ?? tool
  // onUpdate opens the history step; a reset closes it once state has landed.
  const commitSoon = () => window.setTimeout(() => onCommit?.(), 0)

  const change = (patch: Partial<HealTool>, opts?: { commit?: boolean }) => {
    // Fetch the model as soon as the tool is picked, not on the first stroke.
    if (patch.mode === 'remove') preloadModel('inpaint')
    onToolChange({ ...tool, ...patch })
    if (!selected) return
    onUpdate(selected.id, patch, opts)
  }

  // Delete removes the selected spot, / looks for another source, Esc deselects, H hides the outlines.
  useEffect(() => {
    if (disabled) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable))
      ) {
        return
      }
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault()
        onToggleOutlines()
      } else if (e.key === 'Escape' && selectedId) {
        onSelect(null)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        onRemove(selectedId)
      } else if (e.key === '/' && selected && selected.mode !== 'remove') {
        e.preventDefault()
        onNewSource(selected.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [disabled, selectedId, selected, onSelect, onRemove, onNewSource, onToggleOutlines])

  return (
    <section className="panel" aria-label={copy.panels.spotRemoval}>
      <div className="adjust-group__header heal-header">
        <div className="heading-tip">
          <h3 className="adjust-group__title">{copy.panels.spotRemoval}</h3>
          <InfoTip label={t('About spot removal')}>
            {t('Paint over a blemish, dust spot or small object to remove it. Click for a dot, drag for a stroke.')}{' '}
            {t('Remove uses')}{' '}
            <a href="https://github.com/Picsart-AI-Research/MI-GAN" target="_blank" rel="noreferrer">
              MI-GAN
            </a>{' '}
            {t(
              'by Picsart AI Research (MIT). The model is downloaded from Hugging Face the first time you use it and then runs on your device; your photo is never uploaded.',
            )}
          </InfoTip>
        </div>
        {spots.length > 0 && (
          <div className="btn-group heal-actions">
            <button
              type="button"
              className={showOutlines ? 'btn btn--ghost btn--sm btn--on heal-toggle' : 'btn btn--ghost btn--sm heal-toggle'}
              disabled={disabled}
              onClick={onToggleOutlines}
              aria-pressed={showOutlines}
              title={t('Show or hide the spot outlines to judge the result (H)')}
            >
              {t('Show spots')}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" disabled={disabled} onClick={onClear}>
              {t('Clear all')}
            </button>
          </div>
        )}
      </div>

      <div className="brush-tools">
        <div className="segmented" role="group" aria-label={t('Spot mode')}>
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={shown.mode === mode.id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
              aria-pressed={shown.mode === mode.id}
              disabled={disabled}
              title={t(mode.hint)}
              onClick={() => change({ mode: mode.id }, { commit: true })}
            >
              {t(mode.label)}
            </button>
          ))}
        </div>
        <Slider
          label={t('Size')}
          value={shown.size * 100}
          min={0.2}
          max={10}
          step={0.1}
          disabled={disabled}
          format={(v) => v.toFixed(1)}
          onChange={(v, opts) => {
            change({ size: v / 100 })
            onSizePreview()
            if (opts?.commit && selected) commitSoon()
          }}
          onBegin={onBegin}
          onCommit={onCommit}
        />
        <Slider
          label={t('Feather')}
          value={shown.feather * 100}
          min={0}
          max={100}
          step={1}
          defaultValue={30}
          disabled={disabled}
          format={(v) => `${Math.round(v)}%`}
          onChange={(v, opts) => {
            change({ feather: v / 100 })
            if (opts?.commit && selected) commitSoon()
          }}
          onBegin={onBegin}
          onCommit={onCommit}
        />
        <Slider
          label={t('Opacity')}
          value={shown.opacity * 100}
          min={5}
          max={100}
          step={1}
          defaultValue={100}
          disabled={disabled}
          format={(v) => `${Math.round(v)}%`}
          onChange={(v, opts) => {
            change({ opacity: v / 100 })
            if (opts?.commit && selected) commitSoon()
          }}
          onBegin={onBegin}
          onCommit={onCommit}
        />
      </div>

      {selected ? (
        <div className="mask-card__actions">
          {selected.mode === 'remove' ? (
            <span />
          ) : (
            <button
              type="button"
              className="btn btn--sm"
              disabled={disabled}
              onClick={() => onNewSource(selected.id)}
              title={t('Try another place to copy from (/)')}
            >
              {t('New source')}
            </button>
          )}
          <button
            type="button"
            className="link-btn"
            disabled={disabled}
            onClick={() => onRemove(selected.id)}
            title={t('Delete spot (Delete)')}
          >
            {t('Delete spot')}
          </button>
        </div>
      ) : null}

      {inpaint.phase === 'error' ? (
        <ModelProblem model="inpaint" />
      ) : (
        inpaintText && (
          <p className="field-hint heal-status" role="status">
            {inpaintText}
          </p>
        )
      )}

      {spots.length > 0 && (
      <p className="field-hint">
        {(showOutlines
              ? t(
                  '{spots}. Click a spot to select it, then drag its green outline to change where the fix comes from. H hides the outlines.',
                )
              : t('{spots}, outlines hidden. Press H to show them again.')
            ).replace('{spots}', spots.length === 1 ? t('1 spot') : t('{n} spots').replace('{n}', String(spots.length)))}
      </p>
      )}
    </section>
  )
}
