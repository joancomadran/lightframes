import { useEffect, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import {
  describeChange,
  formatSliderValue,
  isResetStep,
  type EditChange,
  type EditGroup,
  type HistoryTimeline,
} from '../lib/editHistory'
import { EDIT_SLIDERS, isNeutralEdits, type BasicEditKey } from '../types/edits'

type HistoryMenuProps = {
  history: HistoryTimeline | null
  onJump: (index: number) => void
  iconProps: Record<string, unknown>
}

type Row = { index: number; label: string; detail?: string }

export function HistoryMenu({ history, onJump, iconProps }: HistoryMenuProps) {
  const { copy, t } = useEditorLang()
  const tx = copy.toolbar
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Vignette and grain sliders are labelled "Amount" inside their own group; name them in full here.
  const sliderName = (key: BasicEditKey): string => {
    if (key === 'vignette') return t('Vignette')
    if (key === 'vignetteMidpoint') return t('Vignette midpoint')
    if (key === 'grain') return t('Grain')
    if (key === 'grainSize') return t('Grain size')
    return t(EDIT_SLIDERS.find((s) => s.key === key)?.label ?? key)
  }
  const groupName: Record<EditGroup, string> = {
    rotate: t('Rotation'),
    crop: t('Crop'),
    hsl: t('HSL'),
    toneCurve: t('Tone curve'),
    colorGrading: t('Color grading'),
    localAdjustments: t('Local adjustment'),
    heal: t('Spot removal'),
    liquify: t('Liquify'),
    background: t('Background'),
    lut: t('LUT look'),
    lens: t('Lens corrections'),
    transform: t('Perspective'),
    lensBlur: t('Lens blur'),
  }
  const changeName = (change: EditChange) =>
    change.kind === 'slider' ? sliderName(change.key) : groupName[change.key]

  const rows: Row[] = []
  if (history) {
    const { states } = history
    rows.push({ index: 0, label: isNeutralEdits(states[0]) ? tx.historyOriginal : tx.historyStart })
    for (let i = 1; i < states.length; i++) {
      const changes = describeChange(states[i - 1], states[i])
      if (changes.length === 0) continue
      if (isResetStep(states[i - 1], states[i])) {
        rows.push({ index: i, label: tx.historyReset })
      } else if (changes.length === 1 && changes[0].kind === 'slider') {
        const change = changes[0]
        rows.push({ index: i, label: sliderName(change.key), detail: formatSliderValue(change.key, change.value) })
      } else {
        const names = changes.slice(0, 2).map(changeName).join(', ')
        const more = changes.length > 2 ? t('{n} more').replace('{n}', String(changes.length - 2)) : undefined
        rows.push({ index: i, label: names, detail: more })
      }
    }
  }
  const current = history?.current ?? 0
  // A step with no visible change is folded into the one before it.
  const shown = rows.reduce((at, row) => (row.index <= current ? row.index : at), 0)
  const steps = rows.length - 1

  return (
    <div className="history-menu" ref={rootRef}>
      <button
        type="button"
        className="btn btn--icon history-menu__toggle"
        onClick={() => setOpen((v) => !v)}
        disabled={!history}
        title={tx.historyTitle}
        aria-label={tx.history}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <svg {...iconProps}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
        {steps > 0 && <span className="history-menu__count">{steps}</span>}
      </button>
      {open && history && (
        <div className="menu history-menu__panel" role="dialog" aria-label={tx.history}>
          <div className="history-menu__head">
            <p className="history-menu__title">{tx.history}</p>
            {steps > 0 && <span className="history-menu__chip">{tx.historySteps(steps)}</span>}
          </div>
          {steps === 0 ? (
            <p className="history-menu__empty">{tx.historyEmpty}</p>
          ) : (
            <ol className="history-menu__list" reversed>
              {[...rows].reverse().map((row) => (
                <li key={row.index}>
                  <button
                    type="button"
                    className={[
                      'history-menu__step',
                      row.index === shown ? 'history-menu__step--current' : '',
                      row.index > current ? 'history-menu__step--undone' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={row.index === shown ? 'step' : undefined}
                    onClick={() => onJump(row.index)}
                  >
                    <span className="history-menu__dot" aria-hidden="true" />
                    <span className="history-menu__label">{row.label}</span>
                    {row.detail && <span className="history-menu__detail">{row.detail}</span>}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="history-menu__note">{tx.historyNote}</p>
        </div>
      )}
    </div>
  )
}
