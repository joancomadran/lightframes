import { useEffect, useRef, useState } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { preloadModel } from '../lib/ai'
import { DENOISE_DOWNLOAD_MB, preloadDenoiser } from '../lib/denoise'
import { DEFAULT_DENOISE_STRENGTH, FREE_UPSCALE, upscaleForExport } from '../lib/pro'
import { openProDialog, usePro } from '../hooks/usePro'
import { InfoTip } from './InfoTip'
import type { ProUnlockSource } from '../lib/analytics'
import {
  DEFAULT_EXPORT_OPTIONS,
  type ExportFormat,
  type ExportFrame,
  type ExportMetadata,
  type ExportOptions,
  type WatermarkPosition,
} from '../types/edits'
import { Slider } from './Slider'
import {
  clearLogoFile,
  ensureLogoPreviewUrl,
  loadLogoSettings,
  saveLogoFile,
  saveLogoSettings,
} from '../lib/logoStore'
import { LOGO_POSITIONS, logoPlacement, type LogoPosition, type LogoWatermark } from '../lib/logoWatermark'

type ExportDialogProps = {
  open: boolean
  initial: ExportOptions
  previewSrc?: string | null
  selectionCount: number
  onClose: () => void
  onExport: (options: ExportOptions) => void
  onLogoPreview?: (logo: LogoWatermark) => void
}

type SizePreset = {
  id: string
  label: string
  detail: string
  maxEdge: number
  frame: Omit<ExportFrame, 'background'> | null
}

const SIZE_PRESETS: Omit<SizePreset, 'label' | 'detail'>[] = [
  { id: 'original', maxEdge: 8192, frame: null },
  { id: 'web', maxEdge: 2048, frame: null },
  { id: 'ig-portrait', maxEdge: 1350, frame: { width: 1080, height: 1350 } },
  { id: 'ig-square', maxEdge: 1080, frame: { width: 1080, height: 1080 } },
  { id: 'ig-story', maxEdge: 1920, frame: { width: 1080, height: 1920 } },
]

const POSITIONS: { id: WatermarkPosition; label: string }[] = [
  { id: 'top-left', label: '↖' },
  { id: 'top-right', label: '↗' },
  { id: 'center', label: '•' },
  { id: 'bottom-left', label: '↙' },
  { id: 'bottom-right', label: '↘' },
]

const LOGO_LABEL = {
  'top-left': 'posTopLeft',
  'top-center': 'posTopCenter',
  'top-right': 'posTopRight',
  'middle-left': 'posMiddleLeft',
  center: 'posCenter',
  'middle-right': 'posMiddleRight',
  'bottom-left': 'posBottomLeft',
  'bottom-center': 'posBottomCenter',
  'bottom-right': 'posBottomRight',
} as const satisfies Record<LogoPosition, string>

function presetFor(options: ExportOptions, presets: SizePreset[]): string {
  const match = presets.find((p) =>
    p.frame
      ? options.frame?.width === p.frame.width && options.frame?.height === p.frame.height
      : !options.frame && options.maxEdge === p.maxEdge,
  )
  return match?.id ?? 'custom'
}

/** A segmented button's classes: active, and gold for a Creator option someone without a key cannot use. */
function segmentClass(active: boolean, creator: boolean): string {
  return ['segmented__btn', active && 'segmented__btn--active', creator && 'segmented__btn--creator'].filter(Boolean).join(' ')
}

function CreatorMark() {
  return (
    <span className="creator-mark" aria-hidden="true">
      ✦
    </span>
  )
}

export function ExportDialog({
  open,
  initial,
  previewSrc = null,
  selectionCount,
  onClose,
  onExport,
  onLogoPreview,
}: ExportDialogProps) {
  const { copy, t } = useEditorLang()
  const ex = copy.export
  const dn = copy.denoise
  const pro = usePro()
  const sizePresets: SizePreset[] = [
    { ...SIZE_PRESETS[0]!, label: ex.original, detail: ex.originalDetail },
    { ...SIZE_PRESETS[1]!, label: ex.web, detail: ex.webDetail },
    { ...SIZE_PRESETS[2]!, label: ex.igPortrait, detail: ex.igPortraitDetail },
    { ...SIZE_PRESETS[3]!, label: ex.igSquare, detail: ex.igSquareDetail },
    { ...SIZE_PRESETS[4]!, label: ex.story, detail: ex.storyDetail },
  ]
  const [options, setOptions] = useState<ExportOptions>(() => ({ ...initial, logo: { ...initial.logo, ...loadLogoSettings() } }))
  const patch = (next: Partial<ExportOptions>) => setOptions((prev) => ({ ...prev, ...next }))
  const mark = options.watermark
  const patchMark = (next: Partial<ExportOptions['watermark']>) =>
    setOptions((prev) => ({ ...prev, watermark: { ...prev.watermark, ...next } }))
  const logo = options.logo
  const patchLogo = (next: Partial<LogoWatermark>) =>
    setOptions((prev) => {
      const merged = { ...prev.logo, ...next }
      saveLogoSettings(merged)
      onLogoPreview?.(merged)
      return { ...prev, logo: merged }
    })
  const fileRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    void ensureLogoPreviewUrl().then(setLogoUrl)
  }, [open])

  useEffect(() => {
    const canvas = previewRef.current
    if (!canvas || !previewSrc || !logo.enabled || !pro) return
    const photo = new Image()
    photo.src = previewSrc
    const stamp = logoUrl ? new Image() : null
    if (stamp && logoUrl) stamp.src = logoUrl
    let cancelled = false
    const draw = () => {
      if (cancelled || !photo.naturalWidth) return
      const max = 280
      const scale = Math.min(1, max / Math.max(photo.naturalWidth, photo.naturalHeight))
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height)
      if (stamp?.naturalWidth) {
        const box = logoPlacement(
          { x: 0, y: 0, w: canvas.width, h: canvas.height },
          { width: stamp.naturalWidth, height: stamp.naturalHeight },
          logo,
        )
        ctx.save()
        ctx.globalAlpha = logo.opacity
        ctx.drawImage(stamp, box.x, box.y, box.w, box.h)
        ctx.restore()
      }
    }
    photo.onload = draw
    if (stamp) stamp.onload = draw
    if (photo.complete) draw()
    return () => {
      cancelled = true
    }
  }, [previewSrc, logo, logoUrl, pro])

  if (!open) return null
  const preset = presetFor(options, sizePresets)
  // Without Creator: AI upscale on one photo at a time, up to 2×, and no noise reduction in the export.
  const batchLocked = !pro && selectionCount > 1
  const denoiseOn = options.denoise > 0 && pro
  // One line says what Creator would change here: the batch, or what it adds.
  const creatorNote: { text: string; source: ProUnlockSource } = batchLocked
    ? { text: ex.creatorBatch, source: 'upscaleBatch' }
    : { text: ex.creatorPitch, source: 'upscale4' }
  const upscaleShown = upscaleForExport(options.upscale, pro, selectionCount).upscale

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={ex.dialog}>
      <button type="button" className="modal__backdrop" aria-label={ex.close} onClick={onClose} />
      <div className="modal__card modal__card--wide export-dialog">
        <div className="export-dialog__scroll">
        <div className="panel__header">
          <h2 className="panel__title">{selectionCount > 1 ? ex.titleMany(selectionCount) : ex.title}</h2>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            {ex.close}
          </button>
        </div>

        <div className="export-section">
          <h3 className="adjust-group__title">{ex.size}</h3>
          <div className="export-presets" role="group" aria-label={ex.sizePreset}>
            {sizePresets.map((item) => (
              <button
                key={item.id}
                type="button"
                className={preset === item.id ? 'export-preset export-preset--active' : 'export-preset'}
                aria-pressed={preset === item.id}
                onClick={() =>
                  patch({
                    maxEdge: item.maxEdge,
                    frame: item.frame ? { ...item.frame, background: options.frame?.background ?? '#ffffff' } : null,
                    ...(item.frame ? { format: 'jpeg' as const } : {}),
                  })
                }
              >
                <span className="export-preset__label">{item.label}</span>
                <span className="export-preset__detail">{item.detail}</span>
              </button>
            ))}
          </div>
          {options.frame ? (
            <div className="field-row">
              <span>{ex.border}</span>
              <span className="btn-group">
                {['#ffffff', '#000000', '#f1ece4'].map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={
                      options.frame?.background === color ? 'swatch-btn swatch-btn--active' : 'swatch-btn'
                    }
                    style={{ background: color }}
                    aria-label={ex.borderColor(color)}
                    onClick={() => patch({ frame: options.frame ? { ...options.frame, background: color } : null })}
                  />
                ))}
              </span>
            </div>
          ) : (
            <Slider
              label={ex.longEdge}
              value={options.maxEdge}
              min={800}
              max={8192}
              step={16}
              format={(v) => (v >= 8192 ? ex.full : `${v}px`)}
              onChange={(maxEdge) => patch({ maxEdge })}
            />
          )}
        </div>

        <section className="export-section export-ai" aria-label={ex.ai}>
          <div className="adjust-group__header">
            <div className="heading-tip">
              <h3 className="adjust-group__title">{ex.ai}</h3>
              <InfoTip label={ex.aiAbout}>
                <span className="info-tip__line">{ex.upscaleHint}</span>
                <span className="info-tip__line">{dn.hint(DENOISE_DOWNLOAD_MB)}</span>
              </InfoTip>
            </div>
          </div>

          <div className="field-row">
            <span className="creator-text">{ex.upscale}</span>
            <span className="segmented segmented--compact" role="group" aria-label={ex.upscale}>
              {([1, 2, 4] as const).map((factor) => {
                const locked = !pro && factor > 1 && (batchLocked || factor > FREE_UPSCALE)
                return (
                  <button
                    key={factor}
                    type="button"
                    className={segmentClass(upscaleShown === factor, locked)}
                    aria-pressed={upscaleShown === factor}
                    aria-label={locked ? `${factor}×, ${copy.pro.badge}` : undefined}
                    onClick={() => {
                      if (locked) return openProDialog(batchLocked ? 'upscaleBatch' : 'upscale4')
                      if (factor > 1) preloadModel('upscale')
                      patch({ upscale: factor })
                    }}
                  >
                    {factor === 1 ? ex.off : `${factor}×`}
                    {locked && <CreatorMark />}
                  </button>
                )
              })}
            </span>
          </div>

          <div className="field-row">
            <span className="creator-text">{dn.option}</span>
            <span className="segmented segmented--compact" role="group" aria-label={dn.option}>
              {([false, true] as const).map((on) => {
                const locked = on && !pro
                return (
                  <button
                    key={String(on)}
                    type="button"
                    className={segmentClass(denoiseOn === on, locked)}
                    aria-pressed={denoiseOn === on}
                    aria-label={locked ? `${ex.on}, ${copy.pro.badge}` : undefined}
                    onClick={() => {
                      if (locked) return openProDialog('denoiseExport')
                      if (on) preloadDenoiser()
                      patch({ denoise: on ? options.denoise || DEFAULT_DENOISE_STRENGTH : 0 })
                    }}
                  >
                    {on ? ex.on : ex.off}
                    {locked && <CreatorMark />}
                  </button>
                )
              })}
            </span>
          </div>
          {/* Without a key the export has no noise reduction, so there is no strength to set. */}
          {pro && denoiseOn && (
            <Slider
              label={dn.strength}
              value={Math.round(options.denoise * 100)}
              min={5}
              max={100}
              step={5}
              format={(v) => `${v}%`}
              onChange={(v) => patch({ denoise: v / 100 })}
            />
          )}

          {!pro && (
            <button type="button" className="creator-strip" onClick={() => openProDialog(creatorNote.source)}>
              <span className="creator-strip__star" aria-hidden="true">
                ✦
              </span>
              <span className="creator-strip__text">{creatorNote.text}</span>
              <span className="creator-strip__cta">Creator →</span>
            </button>
          )}
        </section>

        <div className="export-section">
          <div className="adjust-group__header">
            <div className="heading-tip">
              <h3 className="adjust-group__title">{ex.file}</h3>
              <InfoTip label={ex.fileAbout}>
                <span className="info-tip__line">{ex.filenameTitle}</span>
                <span className="info-tip__line">{ex.metadataHint}</span>
              </InfoTip>
            </div>
          </div>
          <div className="field-row">
            <span>{ex.format}</span>
            <select
              className="field field--sm"
              value={options.format}
              onChange={(e) => patch({ format: e.target.value as ExportFormat })}
            >
              <option value="jpeg">JPEG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </select>
          </div>
          {options.format !== 'png' && (
            <Slider
              label={ex.quality}
              value={Math.round(options.quality * 100)}
              min={50}
              max={100}
              step={1}
              onChange={(q) => patch({ quality: q / 100 })}
            />
          )}
          <label className="field-row">
            <span>{ex.filename}</span>
            <input
              className="field field--sm"
              value={options.filenamePattern}
              onChange={(e) => patch({ filenamePattern: e.target.value })}
              placeholder="{name}-edited"
              title={ex.filenameTitle}
            />
          </label>
          <div className="field-row">
            <span>{ex.metadata}</span>
            <select
              className="field field--sm"
              value={options.metadata}
              onChange={(e) => patch({ metadata: e.target.value as ExportMetadata })}
            >
              <option value="noLocation">{ex.metadataNoLocation}</option>
              <option value="all">{ex.metadataAll}</option>
              <option value="none">{ex.metadataNone}</option>
            </select>
          </div>
        </div>

        <div className="export-section">
          <div className="adjust-group__header">
            <h3 className="adjust-group__title">{ex.watermark}</h3>
            <label className="check">
              <input
                type="checkbox"
                checked={mark.enabled}
                onChange={(e) => patchMark({ enabled: e.target.checked })}
              />
              <span>{ex.add}</span>
            </label>
          </div>
          {mark.enabled && (
            <>
              <input
                className="field"
                value={mark.text}
                onChange={(e) => patchMark({ text: e.target.value })}
                placeholder={t('© Your name')}
                aria-label={ex.watermarkText}
              />
              <div className="field-row">
                <span>{ex.position}</span>
                <span className="segmented segmented--compact" role="group" aria-label={ex.position}>
                  {POSITIONS.map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      className={mark.position === pos.id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                      aria-pressed={mark.position === pos.id}
                      aria-label={pos.id}
                      onClick={() => patchMark({ position: pos.id })}
                    >
                      {pos.label}
                    </button>
                  ))}
                </span>
              </div>
              <Slider
                label={ex.markSize}
                value={Math.round(mark.size * 1000) / 10}
                min={1}
                max={10}
                step={0.1}
                format={(v) => `${v.toFixed(1)}%`}
                onChange={(v) => patchMark({ size: v / 100 })}
              />
              <Slider
                label={ex.opacity}
                value={Math.round(mark.opacity * 100)}
                min={10}
                max={100}
                step={1}
                format={(v) => `${v}%`}
                onChange={(v) => patchMark({ opacity: v / 100 })}
              />
            </>
          )}
        </div>

        <div className="export-section">
          <div className="adjust-group__header">
            <h3 className="adjust-group__title">
              {ex.logo}
              {!pro && <CreatorMark />}
            </h3>
            {pro ? (
              <label className="check">
                <input
                  type="checkbox"
                  checked={logo.enabled}
                  onChange={(e) => patchLogo({ enabled: e.target.checked })}
                />
                <span>{ex.logoAdd}</span>
              </label>
            ) : (
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--creator"
                onClick={() => openProDialog('logo_watermark')}
              >
                {ex.logoLocked}
              </button>
            )}
          </div>
          {pro && logo.enabled && (
            <>
              <p className="field-hint">{ex.logoHint}</p>
              <div className="logo-watermark__row">
                <button type="button" className="btn btn--sm" onClick={() => fileRef.current?.click()}>
                  {logoUrl ? ex.logoReplace : ex.logoUpload}
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      void clearLogoFile().then(() => setLogoUrl(null))
                    }}
                  >
                    {ex.logoRemove}
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/svg+xml,.png,.svg"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (!file) return
                  setLogoError(null)
                  void saveLogoFile(file)
                    .then(() => ensureLogoPreviewUrl())
                    .then(setLogoUrl)
                    .catch((error: unknown) => {
                      const code = error instanceof Error ? error.message : ''
                      setLogoError(code === 'too-large' ? ex.logoTooBig : ex.logoBadType)
                    })
                }}
              />
              {logoError && (
                <p className="field-hint pro-dialog__error" role="alert">
                  {logoError}
                </p>
              )}
              <div className="logo-grid" role="group" aria-label={ex.position}>
                {LOGO_POSITIONS.map((position) => (
                  <button
                    key={position}
                    type="button"
                    className={logo.position === position ? 'logo-grid__btn logo-grid__btn--active' : 'logo-grid__btn'}
                    aria-pressed={logo.position === position}
                    aria-label={ex[LOGO_LABEL[position]]}
                    onClick={() => patchLogo({ position })}
                  />
                ))}
              </div>
              <Slider
                label={ex.markSize}
                value={Math.round(logo.size * 100)}
                min={6}
                max={45}
                step={1}
                format={(v) => `${v}%`}
                onChange={(v) => patchLogo({ size: v / 100 })}
              />
              <Slider
                label={ex.opacity}
                value={Math.round(logo.opacity * 100)}
                min={10}
                max={100}
                step={1}
                format={(v) => `${v}%`}
                onChange={(v) => patchLogo({ opacity: v / 100 })}
              />
              <Slider
                label={ex.margin}
                value={Math.round(logo.margin * 100)}
                min={0}
                max={20}
                step={1}
                format={(v) => `${v}%`}
                onChange={(v) => patchLogo({ margin: v / 100 })}
              />
              {previewSrc && (
                <canvas ref={previewRef} className="logo-watermark__preview" aria-label={ex.logoPreview} />
              )}
            </>
          )}
        </div>
        </div>

        <div className="modal__actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              saveLogoSettings(DEFAULT_EXPORT_OPTIONS.logo)
              onLogoPreview?.(DEFAULT_EXPORT_OPTIONS.logo)
              setOptions(DEFAULT_EXPORT_OPTIONS)
            }}
          >
            {ex.reset}
          </button>
          <button type="button" className="btn btn--accent" onClick={() => onExport(options)}>
            {selectionCount > 1 ? ex.exportFiles(selectionCount) : ex.title}
          </button>
        </div>
      </div>
    </div>
  )
}
