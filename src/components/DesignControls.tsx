import { useEffect, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { GRADIENT_PRESETS, fillCss, fillSwatch, type DesignFill, type GradientStop } from '../lib/design'
import { addCustomFont, allFonts, isCustomFont, registerFont, type FontCategory } from '../lib/designFonts'
import { Slider } from './Slider'

/** Swatches offered next to every colour picker. */
const PALETTE = [
  '#ffffff',
  '#000000',
  '#f3ede2',
  '#c8f560',
  '#ff5a5f',
  '#ff9f1c',
  '#ffd60a',
  '#2ec4b6',
  '#3a86ff',
  '#8338ec',
  '#ff4d94',
  '#6b705c',
]

export function ColorRow({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (color: string) => void
}) {
  const { copy } = useEditorLang()
  const current = value.toLowerCase()
  return (
    <div className="design-colors" role="group" aria-label={label}>
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          className={color === current ? 'design-swatch design-swatch--active' : 'design-swatch'}
          style={{ background: color }}
          title={color}
          aria-label={`${label} ${color}`}
          aria-pressed={color === current}
          onClick={() => onChange(color)}
        />
      ))}
      <label className="design-swatch design-swatch--custom" title={copy.design.customColor}>
        <span className="design-swatch__chip" style={{ background: value }} />
        <input
          type="color"
          value={value.length === 7 ? value : '#ffffff'}
          aria-label={`${copy.design.customColor} (${label})`}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  )
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={String(id)}
          type="button"
          className={value === id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Solid colour or a two-stop gradient, for text, shapes and the page. */
export function FillEditor({
  value,
  allowNone,
  label,
  onChange,
}: {
  value: DesignFill | null
  allowNone?: boolean
  label: string
  /** `key` names the control, so a drag on one slider is one undo step. */
  onChange: (fill: DesignFill | null, key: string) => void
}) {
  const { copy } = useEditorLang()
  const tx = copy.design
  const kind = value?.kind ?? 'none'
  const options = [
    ...(allowNone ? ([['none', tx.fillNone]] as const) : []),
    ['solid', tx.fillSolid] as const,
    ['linear', tx.fillLinear] as const,
    ['radial', tx.fillRadial] as const,
  ]

  const switchKind = (next: string) => {
    if (next === kind) return
    if (next === 'none') return onChange(null, 'fill-kind')
    const base = fillSwatch(value)
    if (next === 'solid') return onChange({ kind: 'solid', color: base }, 'fill-kind')
    const stops: [GradientStop, GradientStop] =
      value && value.kind !== 'solid'
        ? value.stops
        : [
            { color: base, alpha: 1 },
            { color: base === '#000000' ? '#ffffff' : '#000000', alpha: base === '#000000' ? 1 : 0 },
          ]
    onChange(next === 'linear' ? { kind: 'linear', stops, angle: 180 } : { kind: 'radial', stops }, 'fill-kind')
  }

  const setStop = (index: 0 | 1, patch: Partial<GradientStop>, key: string) => {
    if (!value || value.kind === 'solid') return
    const stops = [...value.stops] as [GradientStop, GradientStop]
    stops[index] = { ...stops[index], ...patch }
    onChange({ ...value, stops }, key)
  }

  return (
    <div className="design-fill">
      <Segmented label={label} value={kind} options={options} onChange={switchKind} />
      {value?.kind === 'solid' && (
        <ColorRow value={value.color} label={label} onChange={(color) => onChange({ kind: 'solid', color }, 'fill-color')} />
      )}
      {value && value.kind !== 'solid' && (
        <>
          <div className="design-gradients" role="group" aria-label={tx.gradients}>
            {GRADIENT_PRESETS.map((pair) => (
              <button
                key={pair.join()}
                type="button"
                className="design-gradient-btn"
                style={{ background: `linear-gradient(135deg, ${pair[0]}, ${pair[1]})` }}
                aria-label={`${pair[0]} → ${pair[1]}`}
                onClick={() =>
                  onChange(
                    { ...value, stops: [{ color: pair[0], alpha: 1 }, { color: pair[1], alpha: 1 }] },
                    'fill-preset',
                  )
                }
              />
            ))}
          </div>
          <div className="design-fill__preview" style={{ background: fillCss(value) }} aria-hidden="true" />
          {([0, 1] as const).map((index) => (
            <div key={index} className="design-stop">
              <span className="design-label">{index === 0 ? tx.gradientStart : tx.gradientEnd}</span>
              <ColorRow
                value={value.stops[index].color}
                label={index === 0 ? tx.gradientStart : tx.gradientEnd}
                onChange={(color) => setStop(index, { color }, `stop-color-${index}`)}
              />
              <Slider
                label={tx.opacityShort}
                value={Math.round(value.stops[index].alpha * 100)}
                min={0}
                max={100}
                step={1}
                defaultValue={100}
                format={(v) => `${Math.round(v)}%`}
                onChange={(v) => setStop(index, { alpha: v / 100 }, `stop-alpha-${index}`)}
              />
            </div>
          ))}
          {value.kind === 'linear' && (
            <Slider
              label={tx.angle}
              value={value.angle}
              min={0}
              max={360}
              step={1}
              defaultValue={180}
              format={(v) => `${Math.round(v)}°`}
              onChange={(angle) => onChange({ ...value, angle }, 'fill-angle')}
            />
          )}
        </>
      )}
    </div>
  )
}

const CATEGORY_ORDER: FontCategory[] = ['sans', 'serif', 'display', 'script', 'mono']

/** Font menu with every name drawn in its own font, plus fonts read from a file on this device. */
export function FontPicker({
  value,
  onChange,
  onNotify,
}: {
  value: string
  onChange: (family: string) => void
  onNotify: (message: string, tone?: 'success' | 'error') => void
}) {
  const { copy } = useEditorLang()
  const tx = copy.design
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const fonts = allFonts()

  useEffect(() => {
    registerFont(value)
  }, [value])

  useEffect(() => {
    if (!open) return
    for (const font of allFonts()) registerFont(font.family)
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    rootRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const pick = (family: string) => {
    onChange(family)
    setOpen(false)
  }

  const custom = fonts.filter((f) => isCustomFont(f.family))
  const groups: [string, typeof fonts][] = [
    ...(custom.length ? ([[tx.yourFonts, custom]] as [string, typeof fonts][]) : []),
    ...CATEGORY_ORDER.map(
      (cat) => [tx.categories[cat], fonts.filter((f) => f.category === cat && !isCustomFont(f.family))] as [string, typeof fonts],
    ),
  ]

  return (
    <div className="design-font" ref={rootRef}>
      <button
        type="button"
        className="design-font__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${tx.font}: ${value}`}
        style={{ fontFamily: `"${value}", system-ui, sans-serif` }}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{value}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="design-font__menu">
          <div className="design-font__list" role="listbox" aria-label={tx.font}>
            {groups.map(([title, list]) =>
              list.length ? (
                <div key={title} role="group" aria-label={title}>
                  <div className="design-font__group">{title}</div>
                  {list.map((font) => (
                    <button
                      key={font.family}
                      type="button"
                      role="option"
                      aria-selected={font.family === value}
                      className={font.family === value ? 'design-font__item design-font__item--active' : 'design-font__item'}
                      style={{ fontFamily: `"${font.family}", system-ui, sans-serif` }}
                      onClick={() => pick(font.family)}
                    >
                      {font.family}
                    </button>
                  ))}
                </div>
              ) : null,
            )}
          </div>
          <button type="button" className="btn btn--sm design-font__upload" onClick={() => fileRef.current?.click()}>
            {tx.uploadFont}
          </button>
          <p className="field-hint">{tx.uploadFontHint}</p>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          void addCustomFont(file).then((family) => {
            if (!family) {
              onNotify(tx.fontFailed, 'error')
              return
            }
            onNotify(tx.fontAdded(family), 'success')
            pick(family)
          })
        }}
      />
    </div>
  )
}
