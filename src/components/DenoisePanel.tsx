import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { loadExportSource } from '../hooks/useEditorSession'
import { DENOISE_DOWNLOAD_MB, denoiseRgba, getDenoiseCrash, getDenoiseStatus, subscribeDenoise } from '../lib/denoise'
import {
  currentDenoisePreview,
  getDenoisePreview,
  setDenoisePreview,
  setDenoisePreviewStrength,
  subscribeDenoisePreview,
} from '../lib/denoisePreview'
import { DEFAULT_DENOISE_STRENGTH, FREE_DENOISE_EDGE } from '../lib/pro'
import { exportEditedImage } from '../lib/renderPipeline'
import { DEFAULT_EXPORT_OPTIONS, type PhotoSession } from '../types/edits'
import { InfoTip } from './InfoTip'
import { usePro } from '../hooks/usePro'
import { ProBadge } from './ProDialog'
import { Slider } from './Slider'

/** Side of the square crop the preview denoises: a few tiles, quick even on the CPU. */
const PREVIEW_CROP = 384

type DenoisePanelProps = {
  photo: PhotoSession | null
  disabled?: boolean
  /** Open the export dialog with noise reduction on at this strength. */
  onExport: (strength: number) => void
}

/**
 * The middle of the photo, rendered with its edits at the free export size, as RGBA, with where
 * it sits in that render (the canvas shows the same framing at another scale).
 */
async function centreCrop(photo: PhotoSession) {
  const source = await loadExportSource(photo)
  const { blob } = await exportEditedImage(
    source,
    photo.edits,
    {
      ...DEFAULT_EXPORT_OPTIONS,
      format: 'png',
      maxEdge: FREE_DENOISE_EDGE,
      frame: null,
      upscale: 1,
      denoise: 0,
      watermark: { ...DEFAULT_EXPORT_OPTIONS.watermark, enabled: false },
    },
    photo.name,
  )
  const bitmap = await createImageBitmap(blob)
  const width = Math.min(PREVIEW_CROP, bitmap.width)
  const height = Math.min(PREVIEW_CROP, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not read the photo')
  const x = Math.floor((bitmap.width - width) / 2)
  const y = Math.floor((bitmap.height - height) / 2)
  ctx.drawImage(bitmap, -x, -y)
  const frame = { frameWidth: bitmap.width, frameHeight: bitmap.height }
  bitmap.close()
  return { data: ctx.getImageData(0, 0, width, height).data, x, y, width, height, ...frame }
}

/**
 * AI noise reduction, in the Detail section: runs a preview on a crop of the photo, shown on the
 * canvas over the spot it came from (DenoiseOverlay), then an export with noise reduction on.
 * The strength is Pro.
 */
export function DenoisePanel({ photo, disabled, onExport }: DenoisePanelProps) {
  const { copy } = useEditorLang()
  const text = copy.denoise
  const pro = usePro()
  const status = useSyncExternalStore(subscribeDenoise, getDenoiseStatus, getDenoiseStatus)
  const previewState = useSyncExternalStore(subscribeDenoisePreview, getDenoisePreview, getDenoisePreview)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [crash] = useState(getDenoiseCrash)
  const [strength, setStrength] = useState(DEFAULT_DENOISE_STRENGTH)
  const runRef = useRef(0)

  const shown = currentDenoisePreview(previewState, photo)
  const effective = pro ? strength : DEFAULT_DENOISE_STRENGTH

  // The canvas mixes the preview at the strength set here.
  useEffect(() => setDenoisePreviewStrength(effective), [effective])

  const runPreview = async () => {
    if (!photo || busy) return
    const { id, edits } = photo
    const run = ++runRef.current
    setBusy(true)
    setFailed(false)
    try {
      const crop = await centreCrop(photo)
      const after = await denoiseRgba(crop.data, crop.width, crop.height)
      if (run !== runRef.current) return
      const { data: before, ...place } = crop
      setDenoisePreview({ photoId: id, edits, ...place, before, after })
    } catch (error) {
      console.warn('AI noise reduction failed', error)
      if (run === runRef.current) setFailed(true)
    } finally {
      if (run === runRef.current) setBusy(false)
    }
  }

  const progress =
    busy && status.phase === 'downloading'
      ? text.downloading(Math.round(status.progress * 100))
      : busy && status.phase === 'working'
        ? text.working(Math.round(status.progress * 100))
        : null

  return (
    <section className="adjust-group denoise-card" aria-label={text.title}>
      <div className="adjust-group__header">
        <div className="heading-tip">
          <h3 className="adjust-group__title">{text.title}</h3>
          <InfoTip label={text.about}>{text.text}</InfoTip>
        </div>
        {!pro && <ProBadge source="panel" />}
      </div>

      {shown && <p className="field-hint">{text.onPhoto}</p>}

      {shown && (
        <div className="denoise-card__strength">
          <Slider
            label={text.strength}
            value={Math.round(effective * 100)}
            min={10}
            max={100}
            step={5}
            disabled={!pro}
            format={(v) => `${v}%`}
            onChange={(v) => setStrength(v / 100)}
          />
          {!pro && <ProBadge source="strength" />}
        </div>
      )}

      {progress && (
        <p className="field-hint" role="status">
          {progress}
        </p>
      )}
      {crash && !shown && !busy && !failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {text.crashed(crash.switchedToCpu)}
        </p>
      )}
      {failed && (
        <p className="field-hint denoise-card__error" role="alert">
          {text.failed}
        </p>
      )}
      {!shown && !busy && <p className="field-hint">{text.previewHint}</p>}

      <div className="upscale-card__actions">
        <button
          type="button"
          className="btn btn--sm"
          disabled={disabled || !photo || busy}
          onClick={() => void runPreview()}
        >
          {shown ? text.previewAgain : text.preview}
        </button>
        <button type="button" className="btn btn--sm btn--accent" disabled={disabled || !photo} onClick={() => onExport(effective)}>
          {text.exportButton}
        </button>
      </div>
      {!pro && <p className="field-hint">{text.freeSize(FREE_DENOISE_EDGE)}</p>}
      {!shown && <p className="field-hint">{text.hint(DENOISE_DOWNLOAD_MB)}</p>}
    </section>
  )
}
