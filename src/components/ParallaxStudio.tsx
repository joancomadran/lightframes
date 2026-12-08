import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { PhoneDock } from './PhoneDock'
import { Slider } from './Slider'
import { loadExportSource } from '../hooks/useEditorSession'
import { downloadBlob } from '../lib/files'
import { exportEditedImage } from '../lib/renderPipeline'
import { trackCreatorExportBlocked, trackParallaxExported, trackToolUsed } from '../lib/analytics'
import { hasPreviewLook } from '../lib/creatorPreview'
import { encodeGif, encodeMp4 } from '../lib/parallaxExport'
import {
  GIF_FPS,
  MP4_FPS,
  PARALLAX_ASPECTS,
  PARALLAX_ASPECT_IDS,
  PARALLAX_PATHS,
  coverPlacement,
  frameCount,
  gifSize,
  loopOffset,
  parallaxBlockReason,
  parallaxEnvironment,
  parallaxStrength,
  type ParallaxAspect,
  type ParallaxFollow,
  type ParallaxPath,
} from '../lib/parallax'
import { ensureParallaxReady, loadParallaxLibrary, onParallaxProgress } from '../lib/parallaxRuntime'
import { DEFAULT_EXPORT_OPTIONS, type PhotoSession } from '../types/edits'

export type ParallaxStudioApi = {
  exportMp4: () => void
}

type ParallaxElement = HTMLElement & {
  src: string
  setPointer: (x: number | null, y?: number) => void
  strength: number
  smoothing: number
  trigger: string
  idle: string
  state: string
  stats: { frames: number }
}

function initialFollow(): ParallaxFollow {
  if (typeof window === 'undefined') return 'pointer'
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches ? 'tilt' : 'pointer'
}

type ParallaxStudioProps = {
  photo: PhotoSession | null
  photoCount: number
  phone: boolean
  filmstrip: ReactNode
  onNotify: (message: string) => void
  apiRef?: { current: ParallaxStudioApi | null }
}

const PREVIEW_EDGE = 1920

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

function stemOf(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'lightframes'
}

export function ParallaxStudio({ photo, photoCount, phone, filmstrip, onNotify, apiRef }: ParallaxStudioProps) {
  const { copy } = useEditorLang()
  const tx = copy.parallax
  const block = parallaxBlockReason(parallaxEnvironment())
  const hostRef = useRef<HTMLDivElement>(null)
  const elementRef = useRef<ParallaxElement | null>(null)
  const srcRef = useRef<string | null>(null)
  const [follow, setFollow] = useState<ParallaxFollow>(initialFollow)
  const [amplitude, setAmplitude] = useState(0.7)
  const [path, setPath] = useState<ParallaxPath>('horizontal')
  const [duration, setDuration] = useState(4)
  const [aspect, setAspect] = useState<ParallaxAspect>('4:5')
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'loading' | 'live' | 'failed'>('idle')
  const [progress, setProgress] = useState<number | null>(null)
  const [gyroPrompt, setGyroPrompt] = useState(false)
  const [gyroDenied, setGyroDenied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const photoRef = useRef(photo)
  const photoKey = photo ? `${photo.id}:${JSON.stringify(photo.edits)}` : ''
  const settingsRef = useRef({ amplitude, path, duration, aspect, follow })
  const sideRef = useRef<HTMLElement>(null)

  useEffect(() => {
    photoRef.current = photo
    settingsRef.current = { amplitude, path, duration, aspect, follow }
  })

  useEffect(() => {
    trackToolUsed('parallax')
  }, [])

  const applyLive = useCallback((el: ParallaxElement, mode: ParallaxFollow, amount: number) => {
    el.strength = parallaxStrength(amount)
    el.smoothing = 150
    el.trigger = mode === 'pointer' ? 'hover' : mode === 'tilt' ? 'gyro' : 'manual'
    el.idle = mode === 'loop' ? 'sway' : 'none'
    if (mode !== 'loop') el.setPointer(null)
  }, [])

  useEffect(() => {
    const el = elementRef.current
    if (!el || phase !== 'live') return
    applyLive(el, follow, amplitude)
  }, [follow, amplitude, phase, applyLive])

  useEffect(() => {
    const current = photoRef.current
    if (block || !current) {
      setPhase('idle')
      return
    }
    let cancelled = false
    setPhase('preparing')
    setProgress(null)

    const stopProgress = onParallaxProgress((loaded, total) => {
      if (cancelled) return
      setPhase('loading')
      setProgress(total ? Math.min(1, loaded / total) : null)
    })

    void (async () => {
      try {
        await ensureParallaxReady()
        if (cancelled) return
        const source = await loadExportSource(current)
        if (cancelled || photoRef.current?.id !== current.id) return
        const { blob } = await exportEditedImage(
          source,
          current.edits,
          { ...DEFAULT_EXPORT_OPTIONS, maxEdge: PREVIEW_EDGE, upscale: 1, frame: null },
          current.name,
        )
        if (cancelled || photoRef.current?.id !== current.id) return
        const url = URL.createObjectURL(blob)
        if (cancelled) {
          URL.revokeObjectURL(url)
          return
        }
        if (srcRef.current) URL.revokeObjectURL(srcRef.current)
        srcRef.current = url
        const parent = hostRef.current
        if (!parent) return
        let el = elementRef.current
        if (!el) {
          el = document.createElement('img-auto-parallax') as ParallaxElement
          el.className = 'parallax-view'
          el.setAttribute('alt', '')
          parent.replaceChildren(el)
          elementRef.current = el
        }
        applyLive(el, settingsRef.current.follow, settingsRef.current.amplitude)
        el.src = url
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error('depth-timeout')), 120_000)
          const done = () => {
            window.clearTimeout(timer)
            resolve()
          }
          const fail = () => {
            window.clearTimeout(timer)
            reject(new Error('depth-failed'))
          }
          el.addEventListener('parallax-ready', done, { once: true })
          el.addEventListener('parallax-error', fail, { once: true })
          if (el.state === 'ready') done()
          if (el.state === 'unsupported' || el.state === 'error') fail()
        })
        if (cancelled) return
        const lib = await loadParallaxLibrary()
        const permission = lib.getGyroPermission()
        setGyroPrompt(permission === 'prompt')
        setGyroDenied(permission === 'denied')
        setPhase('live')
      } catch {
        if (!cancelled) setPhase('failed')
      }
    })()

    return () => {
      cancelled = true
      stopProgress()
    }
  }, [block, photoKey, applyLive])

  useEffect(() => {
    return () => {
      elementRef.current?.remove()
      elementRef.current = null
      if (srcRef.current) URL.revokeObjectURL(srcRef.current)
      srcRef.current = null
    }
  }, [])

  const allowMotion = () => {
    void (async () => {
      try {
        const lib = await loadParallaxLibrary()
        const permission = await lib.requestGyroPermission()
        setGyroPrompt(permission === 'prompt')
        setGyroDenied(permission === 'denied')
        if (permission === 'granted' || permission === 'not-required') setFollow('tilt')
      } catch {
        setGyroDenied(true)
      }
    })()
  }

  const runExport = useCallback(
    async (format: 'mp4' | 'gif') => {
      const current = photoRef.current
      const src = srcRef.current
      if (!current || !src || phase !== 'live') {
        onNotify(current ? tx.notReady : tx.needPhoto)
        return
      }
      if (hasPreviewLook(current.edits)) {
        trackCreatorExportBlocked('parallax', 1)
        onNotify(copy.creator.studioHeld)
        return
      }
      const settings = settingsRef.current
      const frame = PARALLAX_ASPECTS[settings.aspect]
      const size = format === 'gif' ? gifSize(frame.width, frame.height) : frame
      const fps = format === 'gif' ? GIF_FPS : MP4_FPS
      const count = frameCount(settings.duration, fps)
      const exportEl = elementRef.current
      if (!exportEl) {
        onNotify(tx.notReady)
        return
      }
      setExporting(true)
      const previousCss = exportEl.style.cssText
      const previousClass = exportEl.className
      exportEl.className = ''
      exportEl.trigger = 'manual'
      exportEl.idle = 'none'
      exportEl.smoothing = 0
      exportEl.strength = parallaxStrength(settings.amplitude)
      // Reuse the live element so export does not open a second WebGPU device.
      exportEl.style.cssText = `position:fixed;left:0;top:0;width:${size.width}px;height:${size.height}px;opacity:0;pointer-events:none;object-fit:cover;z-index:1;`
      const out = document.createElement('canvas')
      out.width = size.width
      out.height = size.height
      const ctx = out.getContext('2d', { willReadFrequently: format === 'gif' })
      try {
        if (!ctx) throw new Error('canvas')
        if (exportEl.state !== 'ready') {
          await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => reject(new Error('depth-timeout')), 120_000)
            const done = () => {
              window.clearTimeout(timer)
              resolve()
            }
            exportEl.addEventListener('parallax-ready', done, { once: true })
            exportEl.addEventListener('parallax-error', () => {
              window.clearTimeout(timer)
              reject(new Error('depth-failed'))
            }, { once: true })
            if (exportEl.state === 'ready') done()
          })
        }
        await nextFrame()
        const draw = async (index: number) => {
          const motion = loopOffset(settings.path, index / count, settings.amplitude)
          exportEl.strength = parallaxStrength(settings.amplitude)
          exportEl.setPointer(motion.x, motion.y)
          const before = exportEl.stats.frames
          for (let step = 0; step < 8; step++) {
            await nextFrame()
            if (exportEl.stats.frames > before) break
          }
          const gpu = exportEl.shadowRoot?.querySelector('canvas')
          if (!gpu || gpu.width < 2 || gpu.height < 2) throw new Error('frame')
          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, size.width, size.height)
          const place = coverPlacement(gpu.width, gpu.height, size.width, size.height, motion.scale)
          ctx.drawImage(gpu, place.dx, place.dy, place.dw, place.dh)
          return out
        }
        const blob =
          format === 'mp4'
            ? await encodeMp4(size.width, size.height, fps, count, draw)
            : await encodeGif(size.width, size.height, fps, count, draw)
        const filename = `${stemOf(current.name)}-3d.${format}`
        downloadBlob(blob, filename)
        trackParallaxExported(format)
        onNotify(tx.exported(filename))
      } catch (error) {
        const code = error instanceof Error ? error.message : ''
        onNotify(code === 'mp4-unavailable' ? tx.noEncoder : tx.exportFailed)
      } finally {
        exportEl.className = previousClass
        exportEl.style.cssText = previousCss
        applyLive(exportEl, settings.follow, settings.amplitude)
        setExporting(false)
      }
    },
    [applyLive, onNotify, phase, tx, copy],
  )

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = { exportMp4: () => void runExport('mp4') }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, runExport])

  const note = block
    ? block === 'insecure'
      ? tx.unsupportedInsecure
      : tx.unsupportedWebgpu
    : !photo
      ? tx.empty
      : phase === 'failed'
        ? tx.unsupportedModel
        : phase === 'loading'
          ? progress != null
            ? `${tx.loadingModel} ${Math.round(progress * 100)}%`
            : tx.loadingModel
          : phase === 'preparing'
            ? tx.preparing
            : exporting
              ? tx.exporting
              : null

  return (
    <div className="workspace parallax">
      {!phone && filmstrip}
      <main className="stage parallax-stage">
        <div ref={hostRef} className="parallax-host" />
        {note && (
          <p className="parallax-note" role="status">
            {note}
          </p>
        )}
        {phone && (
          <PhoneDock
            photoCount={photoCount}
            filmstrip={filmstrip}
            action={{
              kind: 'toggle',
              label: tx.title,
              open: false,
              onToggle: () => sideRef.current?.scrollIntoView({ block: 'nearest' }),
            }}
          />
        )}
      </main>
      <aside ref={sideRef} className="sidebar" role="region" aria-label={tx.region}>
        <div className="sidebar__scroll">
          <section className="panel" aria-label={tx.title}>
            <div className="adjust-group__header">
              <h2 className="adjust-group__title">{tx.title}</h2>
            </div>
            <div className="segmented" role="group" aria-label={tx.follow}>
              {(
                [
                  ['pointer', tx.followPointer],
                  ['tilt', tx.followTilt],
                  ['loop', tx.followLoop],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={follow === id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                  aria-pressed={follow === id}
                  disabled={Boolean(block)}
                  onClick={() => setFollow(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {follow === 'tilt' && gyroPrompt && (
              <button type="button" className="btn btn--labelled" onClick={allowMotion}>
                {tx.allowMotion}
              </button>
            )}
            {follow === 'tilt' && gyroDenied && <p className="field-hint">{tx.motionDenied}</p>}
            <Slider
              label={tx.amplitude}
              value={Math.round(amplitude * 100)}
              min={0}
              max={100}
              step={1}
              defaultValue={70}
              disabled={Boolean(block)}
              format={(value) => `${Math.round(value)}%`}
              onChange={(value) => setAmplitude(value / 100)}
            />
            <h3 className="adjust-group__title">{tx.exportHeading}</h3>
            <div className="segmented" role="group" aria-label={tx.path}>
              {PARALLAX_PATHS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={path === id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                  aria-pressed={path === id}
                  onClick={() => setPath(id)}
                >
                  {id === 'horizontal' ? tx.pathHorizontal : id === 'circle' ? tx.pathCircle : tx.pathZoom}
                </button>
              ))}
            </div>
            <Slider
              label={tx.duration}
              value={duration}
              min={3}
              max={6}
              step={0.5}
              defaultValue={4}
              format={(value) => tx.seconds(value)}
              onChange={(value) => setDuration(value)}
            />
            <div className="segmented" role="group" aria-label={tx.aspect}>
              {PARALLAX_ASPECT_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={aspect === id ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                  aria-pressed={aspect === id}
                  onClick={() => setAspect(id)}
                >
                  {id}
                </button>
              ))}
            </div>
            <div className="parallax-export">
              <button
                type="button"
                className="btn btn--accent"
                disabled={!photo || phase !== 'live' || exporting || Boolean(block)}
                onClick={() => void runExport('mp4')}
              >
                {tx.exportMp4}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!photo || phase !== 'live' || exporting || Boolean(block)}
                onClick={() => void runExport('gif')}
              >
                {tx.exportGif}
              </button>
            </div>
            <p className="field-hint">{tx.gifHint}</p>
            <p className="field-hint">{tx.credit}</p>
          </section>
        </div>
      </aside>
    </div>
  )
}
