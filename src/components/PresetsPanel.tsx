import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePresetThumbnails, type ThumbGeometry } from '../hooks/usePresetThumbnails'
import { useEditorLang } from '../hooks/useEditorLang'
import { openFilmPackDialog, useFilmPack } from '../hooks/useFilmPack'
import { trackFreePackDownload } from '../lib/analytics'
import { BUILTIN_PRESETS, isBuiltinPreset } from '../lib/builtinPresets'
import { downloadBlob } from '../lib/files'
import { buildFilmPackZip } from '../lib/filmPackExport'
import {
  FILM_PACK_GROUPS,
  FILM_PACK_PRESETS,
  filmPackLooksInGroup,
  filmPackPresetLabel,
  isFilmPackPreset,
} from '../lib/filmPackPresets'
import { FREE_PACK_PRESETS, freePackPresetLabel, isFreePackPreset } from '../lib/freePackPresets'
import { buildWelcomePackZip } from '../lib/welcomePackExport'
import {
  WELCOME_PACK_PRESETS,
  isWelcomePackPreset,
  welcomePackPresetLabel,
} from '../lib/welcomePackPresets'
import { openWelcomeCapture, useWelcomePack } from '../hooks/useWelcomePack'
import { freePresetsPackPath, freePresetsPackZipUrl } from '../site/freePresetsPack'
import type { Preset } from '../types/edits'
import { usePhoneSheet } from '../hooks/usePhoneSheet'
import { openProDialog, usePro } from '../hooks/usePro'
import { downloadLookCube, downloadLookXmp } from '../lib/lookExport'
import type { EditParams } from '../types/edits'
import { Section, Sections } from './PanelSections'
import { Slider } from './Slider'

type PresetTileProps = {
  preset: Preset
  thumb: string | undefined
  selected: boolean
  intensity: number
  disabled?: boolean
  locked?: boolean
  lockedLabel?: string
  onApply: (preset: Preset) => void
  onRemove: () => void
  onIntensityChange: (intensity: number) => void
  actions?: ReactNode
  applyLabel: (name: string) => string
  removeLabel: (name: string) => string
  intensityLabel: (name: string) => string
  intensityTitle: string
  showIntensity: boolean
}

function PresetTile({
  preset,
  thumb,
  selected,
  intensity,
  disabled,
  locked,
  lockedLabel,
  onApply,
  onRemove,
  onIntensityChange,
  actions,
  applyLabel,
  removeLabel,
  intensityLabel,
  intensityTitle,
  showIntensity,
}: PresetTileProps) {
  return (
    <li className={selected ? 'preset-grid__item preset-grid__item--active' : 'preset-grid__item'}>
      <button
        type="button"
        className="preset-grid__apply"
        disabled={disabled}
        aria-pressed={selected}
        onClick={() => (selected ? onRemove() : onApply(preset))}
        title={selected ? removeLabel(preset.name) : locked ? lockedLabel : applyLabel(preset.name)}
      >
        <span className="preset-grid__thumb">
          {thumb && <img src={thumb} alt="" draggable={false} />}
          {locked && (
            <span className="preset-grid__lock" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
          )}
        </span>
        <span className="preset-grid__name">{preset.name}</span>
      </button>
      {selected && showIntensity && (
        <div className="preset-grid__intensity">
          <label className="preset-grid__intensity-bar" title={intensityTitle}>
            <span className="preset-grid__intensity-value">{intensity}%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={intensity}
              disabled={disabled}
              aria-label={intensityLabel(preset.name)}
              onChange={(e) => onIntensityChange(Number(e.target.value))}
              onDoubleClick={() => onIntensityChange(100)}
            />
          </label>
        </div>
      )}
      {actions && <div className="preset-grid__actions">{actions}</div>}
    </li>
  )
}

function SectionHead({ title, count }: { title: string; count?: number }) {
  return (
    <div className="preset-section__head">
      <h4 className="preset-section__title">{title}</h4>
      {count !== undefined && <span className="field-row__count">{count}</span>}
    </div>
  )
}

type PresetsPanelProps = {
  presets: Preset[]
  previewSrc: string | null
  previewGeometry: ThumbGeometry | null
  selectedPresetId: string | null
  intensity: number
  disabled?: boolean
  onSave: (name: string) => void
  onUpdateSelected: () => void
  onApply: (preset: Preset) => void
  onPreviewLocked: (preset: Preset) => void
  onRemove: () => void
  onIntensityChange: (intensity: number) => void
  onDelete: (id: string) => void
  onExport: (preset: Preset) => void
  onExportAll: () => void
  onImport: (file: File) => void
  currentEdits?: EditParams | null
  currentName?: string
}

export function PresetsPanel({
  presets,
  previewSrc,
  previewGeometry,
  selectedPresetId,
  intensity,
  disabled,
  onSave,
  onUpdateSelected,
  onApply,
  onPreviewLocked,
  onRemove,
  onIntensityChange,
  onDelete,
  onExport,
  onExportAll,
  onImport,
  currentEdits = null,
  currentName = 'look',
}: PresetsPanelProps) {
  const { lang, copy, t } = useEditorLang()
  const tx = copy.presets
  const owned = useFilmPack()
  const welcomeOwned = useWelcomePack()
  const pro = usePro()
  const exportLook = (name: string, edits: EditParams, kind: 'cube' | 'xmp') => {
    if (!pro) {
      openProDialog('export_lut')
      return
    }
    if (kind === 'cube') downloadLookCube(name, edits)
    else downloadLookXmp(name, edits)
  }
  const [name, setName] = useState('')
  const [zipping, setZipping] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const catalog = [...BUILTIN_PRESETS, ...FREE_PACK_PRESETS, ...WELCOME_PACK_PRESETS, ...FILM_PACK_PRESETS, ...presets]
  const selected = catalog.find((p) => p.id === selectedPresetId) ?? null
  const selectedIsLocked = Boolean(
    selected &&
      (isBuiltinPreset(selected.id) ||
        isFreePackPreset(selected.id) ||
        isFilmPackPreset(selected.id) ||
        isWelcomePackPreset(selected.id)),
  )
  const canSave = Boolean(!disabled && name.trim())
  const canUpdate = Boolean(!disabled && selected && !selectedIsLocked)
  const builtinThumbs = usePresetThumbnails(BUILTIN_PRESETS, previewSrc, previewGeometry)
  const freePackThumbs = usePresetThumbnails(FREE_PACK_PRESETS, previewSrc, previewGeometry)
  const filmThumbs = usePresetThumbnails(FILM_PACK_PRESETS, previewSrc, previewGeometry)
  const welcomeThumbs = usePresetThumbnails(WELCOME_PACK_PRESETS, previewSrc, previewGeometry)
  const customThumbs = usePresetThumbnails(presets, previewSrc, previewGeometry)
  const phone = usePhoneSheet()
  const tabs = copy.panels.sections
  const tileLabels = {
    applyLabel: tx.apply,
    removeLabel: tx.remove,
    intensityLabel: tx.intensity,
    intensityTitle: tx.intensityTitle,
    showIntensity: !phone,
  }
  const stripRef = useRef<HTMLDivElement>(null)
  const filmTitle = tx.filmPack

  useEffect(() => {
    if (!phone) return
    const tile = stripRef.current?.querySelector<HTMLElement>('.preset-grid__item--active')
    const strip = tile?.parentElement
    if (!tile || !strip) return
    strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2
  }, [phone, selectedPresetId])

  const intensitySlider = (ids: readonly string[]) =>
    phone && selected && ids.includes(selected.id) ? (
      <div className="preset-intensity">
        <Slider
          label={tx.intensityShort}
          value={intensity}
          min={0}
          max={100}
          step={1}
          defaultValue={100}
          disabled={disabled}
          format={(v) => `${Math.round(v)}%`}
          onChange={(v) => onIntensityChange(v)}
        />
      </div>
    ) : null

  const downloadFilmPack = async () => {
    if (!owned || zipping) return
    setZipping(true)
    try {
      downloadBlob(await buildFilmPackZip(), 'lightframes-film-pack.zip')
    } finally {
      setZipping(false)
    }
  }

  return (
    <section className="panel panel--presets" aria-label={copy.panels.presets} ref={stripRef}>
      <Sections name="presets" label={tabs.tablist} order={['free', 'welcome', 'film', 'mine']}>
      <Section
        id="free"
        label={tabs.free}
        dot={Boolean(selected && (isBuiltinPreset(selected.id) || isFreePackPreset(selected.id)))}
      >
      <div className="preset-section">
        <SectionHead title={tx.free} />
        <SectionHead title={tx.filters} count={BUILTIN_PRESETS.length} />
        <ul className="preset-grid">
          {BUILTIN_PRESETS.map((preset) => (
            <PresetTile
              key={preset.id}
              preset={{ ...preset, name: t(preset.name) }}
              thumb={builtinThumbs[preset.id]}
              selected={preset.id === selectedPresetId}
              intensity={intensity}
              disabled={disabled}
              onApply={() => onApply(preset)}
              onRemove={onRemove}
              onIntensityChange={onIntensityChange}
              {...tileLabels}
            />
          ))}
        </ul>
      </div>
      {intensitySlider(BUILTIN_PRESETS.map((preset) => preset.id))}

      <div className="preset-section">
        <div className="preset-section__head">
          <h4 className="preset-section__title">{tx.freePack}</h4>
          <span className="field-row__count">{FREE_PACK_PRESETS.length}</span>
        </div>
        <div className="preset-pack">
          <p className="preset-pack__text">{tx.packText}</p>
          <div className="preset-pack__actions">
            <a
              className="btn btn--sm preset-pack__download"
              href={freePresetsPackZipUrl}
              download
              onClick={() => trackFreePackDownload('full-pack')}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {tx.downloadZip}
            </a>
            <a className="preset-pack__more" href={freePresetsPackPath[lang]}>
              {tx.packPage}
            </a>
          </div>
        </div>
        <ul className="preset-grid" aria-label={tx.freePack}>
          {FREE_PACK_PRESETS.map((preset) => {
            const labeled = { ...preset, name: freePackPresetLabel(preset, lang) }
            return (
              <PresetTile
                key={preset.id}
                preset={labeled}
                thumb={freePackThumbs[preset.id]}
                selected={preset.id === selectedPresetId}
                intensity={intensity}
                disabled={disabled}
                onApply={() => onApply(preset)}
                onRemove={onRemove}
                onIntensityChange={onIntensityChange}
                {...tileLabels}
              />
            )
          })}
        </ul>
      </div>
      {intensitySlider(FREE_PACK_PRESETS.map((preset) => preset.id))}
      </Section>

      <Section id="welcome" label={tabs.welcome} dot={Boolean(selected && isWelcomePackPreset(selected.id))}>
      <div className="preset-section preset-section--welcome">
        <div className="preset-section__head">
          <h4 className="preset-section__title">{tx.welcomePack}</h4>
          <span className="field-row__count">{WELCOME_PACK_PRESETS.length}</span>
        </div>
        <p className="preset-pack__text">{welcomeOwned ? tx.welcomePackOwned : tx.welcomePackText}</p>
        <div className="preset-pack__actions">
          {welcomeOwned ? (
            <button
              type="button"
              className="btn btn--sm preset-pack__download"
              disabled={zipping}
              onClick={() => {
                if (!welcomeOwned || zipping) return
                setZipping(true)
                void buildWelcomePackZip()
                  .then((blob) => downloadBlob(blob, 'lightframes-welcome-pack.zip'))
                  .finally(() => setZipping(false))
              }}
            >
              {tx.downloadWelcomeZip}
            </button>
          ) : (
            <button type="button" className="btn btn--accent btn--sm" onClick={() => openWelcomeCapture()}>
              {tx.welcomeCta}
            </button>
          )}
        </div>
        <ul className="preset-grid" aria-label={tx.welcomePack}>
          {WELCOME_PACK_PRESETS.map((preset) => {
            const labeled = { ...preset, name: welcomePackPresetLabel(preset, lang) }
            return (
              <PresetTile
                key={preset.id}
                preset={labeled}
                thumb={welcomeThumbs[preset.id]}
                selected={preset.id === selectedPresetId}
                intensity={intensity}
                disabled={disabled}
                locked={!welcomeOwned}
                lockedLabel={tx.welcomeLocked(labeled.name)}
                onApply={() => (welcomeOwned ? onApply(preset) : onPreviewLocked(preset))}
                onRemove={onRemove}
                onIntensityChange={onIntensityChange}
                {...tileLabels}
              />
            )
          })}
        </ul>
      </div>
      {intensitySlider(WELCOME_PACK_PRESETS.map((preset) => preset.id))}
      </Section>

      <Section id="film" label={tabs.film} dot={Boolean(selected && isFilmPackPreset(selected.id))} creator>
      <div className="preset-section preset-section--film">
        <div className="preset-film">
        <div className="preset-film__head">
          <span className="creator-promo__tag">✦ {filmTitle}</span>
          {owned ? (
            <span className="preset-film__included">{tx.filmPackIncluded}</span>
          ) : (
            <span className="field-row__count">{FILM_PACK_PRESETS.length}</span>
          )}
        </div>
        <p className="preset-pack__text">{owned ? tx.filmPackOwned : tx.filmPackText}</p>
        <div className="preset-pack__actions">
          {owned ? (
            <button
              type="button"
              className="btn btn--sm preset-pack__download"
              disabled={zipping}
              onClick={() => void downloadFilmPack()}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {tx.downloadFilmZip}
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--accent btn--sm preset-film__buy" onClick={() => openFilmPackDialog('film_pack')}>
                {tx.buyFilmPack}
              </button>
              <button type="button" className="preset-pack__more" onClick={() => openFilmPackDialog('film_pack', true)}>
                {tx.haveFilmKey}
              </button>
            </>
          )}
        </div>
        {FILM_PACK_GROUPS.map((group) => {
          const looks = filmPackLooksInGroup(group)
          return (
            <div key={group} className="preset-film-group">
              <SectionHead title={tx[group]} count={looks.length} />
              <ul className="preset-grid" aria-label={tx[group]}>
                {looks.map((look) => {
                  const preset = FILM_PACK_PRESETS.find((item) => item.id === `film:${look.id}`)!
                  const labeled = { ...preset, name: filmPackPresetLabel(preset, lang) }
                  return (
                    <PresetTile
                      key={preset.id}
                      preset={labeled}
                      thumb={filmThumbs[preset.id]}
                      selected={preset.id === selectedPresetId}
                      intensity={intensity}
                      disabled={disabled}
                      locked={!owned}
                      lockedLabel={tx.locked(labeled.name)}
                      onApply={() => (owned ? onApply(preset) : onPreviewLocked(preset))}
                      onRemove={onRemove}
                      onIntensityChange={onIntensityChange}
                      {...tileLabels}
                    />
                  )
                })}
              </ul>
            </div>
          )
        })}
        </div>
      </div>
      {intensitySlider(FILM_PACK_PRESETS.map((preset) => preset.id))}
      </Section>

      <Section id="mine" label={tabs.mine} dot={Boolean(selected && presets.includes(selected))}>
      <div className="adjust-group__header">
        <h3 className="adjust-group__title">{copy.panels.presets}</h3>
        <div className="btn-group">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => fileRef.current?.click()}
            title={tx.importTitle}
          >
            {tx.import}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={presets.length === 0}
            onClick={onExportAll}
            title={tx.backupTitle}
          >
            {tx.backup}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.xmp,.cube,application/json,application/octet-stream,text/plain"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onImport(file)
            e.target.value = ''
          }}
        />
      </div>

      <form
        className="preset-save"
        onSubmit={(e) => {
          e.preventDefault()
          if (!canSave) return
          onSave(name)
          setName('')
        }}
      >
        <input
          className="preset-save__input"
          type="text"
          placeholder={tx.savePlaceholder}
          aria-label={tx.saveLabel}
          value={name}
          disabled={disabled}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn--accent btn--sm" disabled={!canSave}>
          {tx.save}
        </button>
      </form>

      <div className={pro ? 'look-export' : 'look-export look-export--locked'}>
        <div className="look-export__head">
          <span>{tx.exportLook}</span>
          {pro ? (
            <span className="pro-badge pro-badge--static">{copy.pro.badge}</span>
          ) : (
            <span className="creator-mark" aria-hidden="true">✦</span>
          )}
        </div>
        <p className="preset-hint">{tx.exportLookHint}</p>
        <div className="look-export__actions">
          <button
            type="button"
            className={pro ? 'btn btn--sm' : 'btn btn--sm btn--creator'}
            disabled={disabled || !currentEdits}
            title={pro ? tx.exportCube : tx.exportLookLocked}
            onClick={() => currentEdits && exportLook(currentName, currentEdits, 'cube')}
          >
            {tx.exportCube}
          </button>
          <button
            type="button"
            className={pro ? 'btn btn--sm' : 'btn btn--sm btn--creator'}
            disabled={disabled || !currentEdits}
            title={pro ? tx.exportXmp : tx.exportLookLocked}
            onClick={() => currentEdits && exportLook(currentName, currentEdits, 'xmp')}
          >
            {tx.exportXmp}
          </button>
        </div>
      </div>

      {presets.length === 0 ? (
        <p className="preset-hint">{tx.empty}</p>
      ) : (
        <div className="preset-section">
          <SectionHead title={tx.mine} count={presets.length} />
          <ul className="preset-grid">
            {presets.map((preset) => (
              <PresetTile
                key={preset.id}
                preset={preset}
                thumb={customThumbs[preset.id]}
                selected={preset.id === selectedPresetId}
                intensity={intensity}
                disabled={disabled}
                onApply={onApply}
                onRemove={onRemove}
                onIntensityChange={onIntensityChange}
                {...tileLabels}
                actions={
                  <>
                    {preset.id === selectedPresetId && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm btn--icon"
                        disabled={!canUpdate}
                        onClick={onUpdateSelected}
                        title={tx.updateTitle}
                        aria-label={tx.update(preset.name)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--icon"
                      onClick={() => exportLook(preset.name, preset.edits, 'cube')}
                      title={pro ? tx.exportCube : tx.exportLookLocked}
                      aria-label={`${pro ? tx.exportCube : tx.exportLookLocked}: ${preset.name}`}
                    >
                      LUT
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--icon"
                      onClick={() => exportLook(preset.name, preset.edits, 'xmp')}
                      title={pro ? tx.exportXmp : tx.exportLookLocked}
                      aria-label={`${pro ? tx.exportXmp : tx.exportLookLocked}: ${preset.name}`}
                    >
                      XMP
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--icon"
                      onClick={() => onExport(preset)}
                      title={tx.downloadTitle}
                      aria-label={tx.download(preset.name)}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--icon"
                      onClick={() => onDelete(preset.id)}
                      title={tx.deleteTitle}
                      aria-label={tx.delete(preset.name)}
                    >
                      ×
                    </button>
                  </>
                }
              />
            ))}
          </ul>
        </div>
      )}
      {intensitySlider(presets.map((preset) => preset.id))}
      </Section>
      </Sections>
    </section>
  )
}
