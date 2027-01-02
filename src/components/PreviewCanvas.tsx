import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { trackToolUsed } from '../lib/analytics'
import {
  computeHistogram,
  drawClippingOverlay,
  type ClippingStats,
  type HistogramBins,
} from '../lib/histogram'
import {
  computeAutoTone,
  computeAutoWhiteBalance,
  computeMaskPreview,
  healSearchImage,
  prepareBaseWithCutout,
  sampleBaseLinear,
  whiteBalanceForNeutral,
  type BaseImage,
  type RenderSource,
} from '../lib/imageProcessing'
import { rotatedBounds, type FrameSize } from '../lib/crop'
import { healKey, rankHealSources } from '../lib/heal'
import { liquifyField, liquifyKey } from '../lib/liquify'
import { getAiVersion, subscribeAi } from '../lib/ai'
import { ensureCutout, getCutout, setSourceKey } from '../lib/cutout'
import { ensureDepth, getDepth } from '../lib/depth'
import { FocusOverlay, type FocusOverlayConfig } from './FocusOverlay'
import { DenoiseOverlay, type DenoiseOverlayConfig } from './DenoiseOverlay'
import { ensurePatches } from '../lib/inpaint'
import { decodeObjectUrl } from '../lib/photoLoad'
import { loadRawPreview } from '../lib/rawDecode'
import { developBase } from '../lib/renderPipeline'
import { isPro } from '../lib/pro'
import { loadLogoSettings, logoImage, subscribeLogo } from '../lib/logoStore'
import { drawLogoWatermark } from '../lib/logoWatermark'
import {
  isRangeActive,
  needsCutout,
  needsDepth,
  stepRotate,
  type EditParams,
  type HealSpot,
  type LocalAdjustment,
  type UprightMode,
} from '../types/edits'
import { analyzeChromaticAberration, analyzeUpright } from '../lib/geometryAnalysis'
import type { Angles } from '../lib/upright'
import { COARSE_QUERY, PHONE_QUERY, useMediaQuery } from '../hooks/useMediaQuery'
import { useEditorLang } from '../hooks/useEditorLang'
import type { SamplePhoto } from '../lib/files'
import { sampleThumb } from '../lib/sampleThumbs'
import { AppMark } from './AppMark'
import { CropOverlay, type CropOverlayConfig } from './CropOverlay'
import { DemoVideoDialog } from './DemoVideoDialog'
import { HealOverlay, type HealOverlayConfig } from './HealOverlay'
import { RefineOverlay, type RefineOverlayConfig } from './RefineOverlay'
import { InstallButton } from './InstallButton'
import { LiquifyOverlay, type LiquifyOverlayConfig } from './LiquifyOverlay'
import { MaskOverlay, type MaskOverlayConfig } from './MaskOverlay'
import { DonateButton } from './DonateButton'
import { GithubStar } from './GithubStar'
import { PrivacyBadge } from './PrivacyBadge'

/** What the panels can ask of the preview (it owns the pixels the auto tools read). */
export type PreviewApi = {
  autoTone: () => ReturnType<typeof computeAutoTone> | null
  autoWhiteBalance: () => ReturnType<typeof computeAutoWhiteBalance> | null
  /**
   * Where a spot's replacement should come from. With `next`, the candidate
   * after the one it uses now (to cycle through alternatives).
   */
  healSource: (spot: HealSpot, next?: boolean) => { dx: number; dy: number } | null
  /** Camera angles that straighten the photo for an Upright mode; null without enough straight lines. */
  upright: (mode: Exclude<UprightMode, 'off'>) => Angles | null
  /** Chromatic aberration sliders that cancel the measured fringes; null when nothing measurable. */
  autoChromaticAberration: () => { caRed: number; caBlue: number } | null
}

type WhiteBalance = { temperature: number; tint: number }

type PreviewCanvasProps = {
  src: string | null
  /** RAW original: developed from sensor data; `src` is only the fallback. */
  rawFile?: Blob | null
  edits: EditParams
  name?: string
  compareMode?: boolean
  /** Before / after slider over the image. */
  split?: boolean
  onToggleSplit?: () => void
  showClipping?: boolean
  scrubbing?: boolean
  onRotate?: (next: EditParams['rotate']) => void
  onHistogram?: (bins: HistogramBins, clipping: ClippingStats) => void
  /** When set, show the uncropped frame with an editable crop box. */
  cropOverlay?: CropOverlayConfig | null
  /** When set, draw editable local masks (and the brush) over the image. */
  maskOverlay?: MaskOverlayConfig | null
  /** When set, paint and edit spot removal over the image. */
  healOverlay?: HealOverlayConfig | null
  /** When set, paint keep / erase fixes onto the background cutout (takes over from healOverlay). */
  refineOverlay?: RefineOverlayConfig | null
  /** When set, a click on the photo picks the lens blur's focus (takes over from healOverlay). */
  focusOverlay?: FocusOverlayConfig | null
  /** When set, push, bloat, pinch and twirl the photo with a brush. */
  liquifyOverlay?: LiquifyOverlayConfig | null
  /** The noise reduction preview, drawn over the spot of the photo it came from. */
  denoiseOverlay?: DenoiseOverlayConfig | null
  /** Mask to tint red over the image (mask overlay, O). */
  maskTint?: LocalAdjustment | null
  /** A square guide grid over the photo, for judging straight lines. */
  showGrid?: boolean
  /** While set, clicking the image picks a neutral point for white balance. */
  onPickWhiteBalance?: ((wb: WhiteBalance) => void) | null
  apiRef?: { current: PreviewApi | null }
  /** Full-resolution size of the uncropped (rotated + straightened) frame. */
  onFrameSize?: (size: FrameSize) => void
  /** Shown as the primary action of the empty state. */
  onOpen?: (opts?: { folder?: boolean }) => void
  /** Secondary empty-state action: load the demo photos. */
  onOpenSamples?: () => void
  /** Load one demo photo from its empty-state thumbnail. */
  onOpenSample?: (name: SamplePhoto) => void
  /** Came from a RAW page: the empty state asks for RAW files. */
  rawIntent?: boolean
}

export type Size = { w: number; h: number }
type Pan = { x: number; y: number }

const MIN_ZOOM = 0.1
const MAX_ZOOM = 8
const ZOOM_STEP = 1.25
/** How long a finger rests on the photo before it shows the unedited version. */
const HOLD_MS = 280
type WebkitFullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => void
}
type WebkitFullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void }

/**
 * The browser's own fullscreen. iPhone Safari only has it for <video>, older
 * iPadOS only with the webkit prefix, and the home screen app not at all: there
 * the preview fills the app window instead, which has no browser bars.
 */
const nativeFullscreen =
  typeof document !== 'undefined' &&
  Boolean(document.fullscreenEnabled || (document as WebkitFullscreenDocument).webkitFullscreenEnabled)

function fullscreenElement(): Element | null {
  const doc = document as WebkitFullscreenDocument
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}
const PREVIEW_FAST = 960
const PREVIEW_IDLE = 1800
const BACKGROUND_KEY = 'lightframes:preview-background'

type PreviewBackground = 'black' | 'white'

function loadBackground(): PreviewBackground {
  try {
    return localStorage.getItem(BACKGROUND_KEY) === 'white' ? 'white' : 'black'
  } catch {
    return 'black'
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function fitScaleFor(content: Size, viewport: Size): number {
  if (content.w <= 0 || content.h <= 0 || viewport.w <= 0 || viewport.h <= 0) {
    return 1
  }
  return Math.min(viewport.w / content.w, viewport.h / content.h)
}

function panAfterZoom(args: {
  prevZoom: number
  nextZoom: number
  prevPan: Pan
  content: Size
  viewport: Size
  anchorX: number
  anchorY: number
}): Pan {
  const fit = fitScaleFor(args.content, args.viewport)
  const prevScale = fit * args.prevZoom
  const nextScale = fit * args.nextZoom
  if (prevScale <= 0 || nextScale <= 0) return args.prevPan

  const prevTx =
    (args.viewport.w - args.content.w * prevScale) / 2 + args.prevPan.x
  const prevTy =
    (args.viewport.h - args.content.h * prevScale) / 2 + args.prevPan.y
  const ix = (args.anchorX - prevTx) / prevScale
  const iy = (args.anchorY - prevTy) / prevScale
  const nextTx = args.anchorX - ix * nextScale
  const nextTy = args.anchorY - iy * nextScale

  return {
    x: nextTx - (args.viewport.w - args.content.w * nextScale) / 2,
    y: nextTy - (args.viewport.h - args.content.h * nextScale) / 2,
  }
}

/** Pixel size of the original, before any preview downscaling. */
function sourceSize(source: RenderSource): Size {
  if ('kind' in source) {
    return { w: source.fullWidth ?? source.width, h: source.fullHeight ?? source.height }
  }
  if (source instanceof HTMLImageElement) return { w: source.naturalWidth, h: source.naturalHeight }
  return { w: source.width, h: source.height }
}

async function paintLogoPreview(ctx: CanvasRenderingContext2D, width: number, height: number): Promise<void> {
  if (!isPro()) return
  const mark = loadLogoSettings()
  if (!mark.enabled) return
  const logo = await logoImage()
  if (!logo) return
  drawLogoWatermark(ctx, logo.image, logo, mark, { x: 0, y: 0, w: width, h: height })
}

export function PreviewCanvas({
  src,
  rawFile = null,
  edits,
  name,
  compareMode = false,
  split = false,
  onToggleSplit,
  showClipping = false,
  scrubbing = false,
  onRotate,
  onHistogram,
  cropOverlay = null,
  maskOverlay = null,
  healOverlay = null,
  refineOverlay = null,
  focusOverlay = null,
  liquifyOverlay = null,
  denoiseOverlay = null,
  maskTint = null,
  showGrid = false,
  onPickWhiteBalance = null,
  apiRef,
  onFrameSize,
  onOpen,
  onOpenSamples,
  onOpenSample,
  rawIntent = false,
}: PreviewCanvasProps) {
  const { copy, t } = useEditorLang()
  const coarsePointer = useMediaQuery(COARSE_QUERY)
  const phone = useMediaQuery(PHONE_QUERY)
  const [logoTick, setLogoTick] = useState(0)
  useEffect(() => subscribeLogo(() => setLogoTick((n) => n + 1)), [])
  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const clipRef = useRef<HTMLCanvasElement>(null)
  const beforeRef = useRef<HTMLCanvasElement>(null)
  const tintRef = useRef<HTMLCanvasElement>(null)
  const baseCacheRef = useRef<{ source: RenderSource; key: string; base: BaseImage } | null>(null)
  /** Which base was drawn into which "before" canvas (it remounts every time the split opens). */
  const beforeCacheRef = useRef<{ base: BaseImage; canvas: HTMLCanvasElement } | null>(null)
  const renderStateRef = useRef({ busy: false, dirty: false })
  const sourceRef = useRef<RenderSource | null>(null)
  const frameRef = useRef(0)
  const idleTimerRef = useRef(0)
  const viewRef = useRef({
    zoom: 1,
    pan: { x: 0, y: 0 },
    content: { w: 0, h: 0 },
    viewport: { w: 0, h: 0 },
  })
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)
  // Touch gestures: every active pointer (viewport coords), the pinch baseline and the last tap.
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  // Touch and hold shows the unedited photo until the finger lifts.
  const holdRef = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null)
  const [holding, setHolding] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  /** Bases currently drawn on the main and the "before" canvas: the before layer only shows once they match. */
  const [renderedBase, setRenderedBase] = useState<BaseImage | null>(null)
  const [beforeBase, setBeforeBase] = useState<BaseImage | null>(null)
  const pinchRef = useRef<{
    dist: number
    mid: { x: number; y: number }
    zoom: number
    pan: Pan
  } | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 })
  const [contentSize, setContentSize] = useState<Size>({ w: 0, h: 0 })
  const [viewportSize, setViewportSize] = useState<Size>({ w: 0, h: 0 })
  const [maxEdge, setMaxEdge] = useState(PREVIEW_IDLE)
  const [background, setBackground] = useState<PreviewBackground>(loadBackground)
  const [nativeOn, setNativeOn] = useState(false)
  // Fills the app window where the browser has no fullscreen (iPhone, the iPad home screen app).
  const [windowFill, setWindowFill] = useState(false)
  const fullscreen = nativeOn || windowFill
  const [sourceVersion, setSourceVersion] = useState(0)
  /** Full-size dimensions of the loaded source (spot removal maps through them). */
  const [sourceDims, setSourceDims] = useState<Size | null>(null)
  /** Changes when a model result lands (inpainted patch, cutout), so the render picks it up. */
  const aiVersion = useSyncExternalStore(subscribeAi, getAiVersion)
  /** The `src` whose pixels are loaded; a RAW is still developing until it matches. */
  const [readySrc, setReadySrc] = useState<string | null>(null)
  /** Object URL that failed to decode. A re-render must not start another decode. */
  const [loadErrorSrc, setLoadErrorSrc] = useState<string | null>(null)
  const failedSrcs = useRef(new Set<string>())
  const rawKey = rawFile instanceof File ? `${rawFile.name}\0${rawFile.size}` : rawFile ? 'blob' : ''
  const loadError = Boolean(src) && loadErrorSrc === src
  const developingRaw = Boolean(rawFile) && readySrc !== src && !loadError
  const [splitPos, setSplitPos] = useState(0.5)

  const cropActive = cropOverlay != null
  // While cropping, render the whole frame (keeping straighten) so the box can move freely.
  const renderEdits = useMemo<EditParams>(
    () =>
      cropActive
        ? { ...edits, crop: { x: 0, y: 0, width: 1, height: 1, straighten: edits.crop.straighten } }
        : edits,
    [edits, cropActive],
  )
  const frameSizeRef = useRef<FrameSize>({ w: 0, h: 0, image: { w: 0, h: 0 } })
  const splitActive = split && !compareMode && !cropActive
  // Everything the async render loop reads, refreshed every render.
  const latestRef = useRef({ renderEdits, edits, maxEdge, compareMode, showClipping, splitActive, onHistogram })
  useLayoutEffect(() => {
    latestRef.current = { renderEdits, edits, maxEdge, compareMode, showClipping, splitActive, onHistogram }
  })

  useLayoutEffect(() => {
    viewRef.current = { zoom, pan, content: contentSize, viewport: viewportSize }
  })

  // A new photo, rotation or crop mode re-fits the view (state adjusted during render).
  const viewKey = `${src}|${edits.rotate ?? 0}|${cropActive}`
  const [fittedKey, setFittedKey] = useState(viewKey)
  if (viewKey !== fittedKey) {
    setFittedKey(viewKey)
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  // Drop to the fast preview size while a slider moves; the idle size returns after a pause.
  if (scrubbing && maxEdge !== PREVIEW_FAST) setMaxEdge(PREVIEW_FAST)

  const fitScale = fitScaleFor(contentSize, viewportSize)
  const scale = fitScale * zoom
  const tx = (viewportSize.w - contentSize.w * scale) / 2 + pan.x
  const ty = (viewportSize.h - contentSize.h * scale) / 2 + pan.y

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  const applyZoom = useCallback((nextZoom: number, anchorX: number, anchorY: number) => {
    const view = viewRef.current
    const z = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM)
    const nextPan = panAfterZoom({
      prevZoom: view.zoom,
      nextZoom: z,
      prevPan: view.pan,
      content: view.content,
      viewport: view.viewport,
      anchorX,
      anchorY,
    })
    setZoom(z)
    setPan(nextPan)
  }, [])

  const zoomBy = useCallback(
    (factor: number) => {
      const view = viewRef.current
      applyZoom(view.zoom * factor, view.viewport.w / 2, view.viewport.h / 2)
    },
    [applyZoom],
  )

  const onFrameSizeRef = useRef(onFrameSize)
  useLayoutEffect(() => {
    onFrameSizeRef.current = onFrameSize
  })
  const reportFrameSize = useCallback((source: RenderSource) => {
    const onFrameSize = onFrameSizeRef.current
    if (!onFrameSize) return
    const { edits } = latestRef.current
    const turn = edits.rotate ?? 0
    const quarter = turn === 90 || turn === 270
    const size = sourceSize(source)
    const ow = quarter ? size.h : size.w
    const oh = quarter ? size.w : size.h
    const bounds = rotatedBounds({ w: ow, h: oh }, edits.crop.straighten)
    const next = { w: Math.round(bounds.w), h: Math.round(bounds.h), image: { w: ow, h: oh } }
    const prev = frameSizeRef.current
    if (prev.w === next.w && prev.h === next.h && prev.image.w === ow && prev.image.h === oh) return
    frameSizeRef.current = next
    onFrameSize(next)
  }, [])

  const getBase = useCallback((source: RenderSource, renderEdits: EditParams, maxEdge: number) => {
    const c = renderEdits.crop
    const cutout = needsCutout(renderEdits) ? getCutout(source) : null
    const depth = needsDepth(renderEdits) ? getDepth(source) : null
    const key = `${depth ? `depth${JSON.stringify(renderEdits.lensBlur?.focus ?? null)}|` : ''}${maxEdge}|${renderEdits.rotate}|${c.x},${c.y},${c.width},${c.height},${c.straighten}|${healKey(renderEdits.heal)}|${liquifyKey(renderEdits.liquify)}|${cutout ? `cut${JSON.stringify(renderEdits.background.refine)}` : ''}|${JSON.stringify(renderEdits.lens ?? null)}|${JSON.stringify(renderEdits.transform ?? null)}`
    const cached = baseCacheRef.current
    if (cached && cached.source === source && cached.key === key) return cached.base
    const base = prepareBaseWithCutout(source, renderEdits, maxEdge, cutout, depth)
    if (base) baseCacheRef.current = { source, key, base }
    return base
  }, [])

  /**
   * Render loop: at most one develop in flight; edits that arrive meanwhile
   * mark it dirty and it runs again with the latest settings.
   */
  const renderNow = useCallback(async () => {
    const state = renderStateRef.current
    if (state.busy) {
      state.dirty = true
      return
    }
    state.busy = true
    try {
      do {
        state.dirty = false
        const source = sourceRef.current
        const canvas = canvasRef.current
        if (!source || !canvas) break
        const { renderEdits, maxEdge, compareMode, showClipping, splitActive, onHistogram } =
          latestRef.current
        reportFrameSize(source)
        const base = getBase(source, renderEdits, maxEdge)
        if (!base) break
        const imageData = await developBase(base, renderEdits, { bypass: compareMode })
        if (sourceRef.current !== source) break

        canvas.width = base.width
        canvas.height = base.height
        const previewCtx = canvas.getContext('2d')
        previewCtx?.putImageData(imageData, 0, 0)
        if (previewCtx && !compareMode) {
          void paintLogoPreview(previewCtx, canvas.width, canvas.height)
        }
        setContentSize({ w: base.width, h: base.height })
        setRenderedBase(base)
        if (onHistogram && !compareMode) {
          const { bins, clipping } = computeHistogram(imageData)
          onHistogram(bins, clipping)
        }
        const clipCanvas = clipRef.current
        if (clipCanvas) {
          if (showClipping && !compareMode) {
            drawClippingOverlay(clipCanvas, imageData)
          } else {
            clipCanvas.width = 0
            clipCanvas.height = 0
          }
        }

        const beforeCanvas = beforeRef.current
        const beforeCache = beforeCacheRef.current
        if (
          splitActive &&
          beforeCanvas &&
          (beforeCache?.base !== base || beforeCache.canvas !== beforeCanvas)
        ) {
          const before = await developBase(base, renderEdits, { bypass: true })
          beforeCanvas.width = base.width
          beforeCanvas.height = base.height
          beforeCanvas.getContext('2d')?.putImageData(before, 0, 0)
          beforeCacheRef.current = { base, canvas: beforeCanvas }
          setBeforeBase(base)
        }
      } while (state.dirty)
    } finally {
      state.busy = false
    }
  }, [getBase, reportFrameSize])

  const pickBase = () => baseCacheRef.current?.base ?? null

  /** Draw the unedited photo onto the "before" canvas for the base on screen, unless it is already there. */
  const renderBefore = useCallback(async () => {
    const canvas = beforeRef.current
    const base = baseCacheRef.current?.base
    if (!canvas || !base) return
    const cached = beforeCacheRef.current
    if (cached?.base !== base || cached.canvas !== canvas) {
      const before = await developBase(base, latestRef.current.renderEdits, { bypass: true })
      if (baseCacheRef.current?.base !== base) return
      canvas.width = base.width
      canvas.height = base.height
      canvas.getContext('2d')?.putImageData(before, 0, 0)
      beforeCacheRef.current = { base, canvas }
    }
    setBeforeBase(base)
  }, [])

  useEffect(() => {
    if (holding) void renderBefore()
  }, [holding, renderBefore])

  const cancelHold = () => {
    if (holdRef.current) window.clearTimeout(holdRef.current.timer)
    holdRef.current = null
    setHolding(false)
  }

  const findHealSource = useCallback((spot: HealSpot, next = false) => {
    const source = sourceRef.current
    if (!source) return null
    // Search the photo as healed by the spots applied before this one, so fixes can build on each other.
    const spots = latestRef.current.edits.heal
    const index = spots.findIndex((s) => s.id === spot.id)
    const pixels = healSearchImage(source, index >= 0 ? spots.slice(0, index) : spots)
    if (!pixels) return null
    const ranked = rankHealSources(pixels, spot)
    if (!next) return ranked[0] ?? null
    if (ranked.length === 0) return null
    // Step past the candidate closest to the current source.
    let current = 0
    ranked.forEach((r, i) => {
      const best = ranked[current]!
      if (Math.hypot(r.dx - spot.dx, r.dy - spot.dy) < Math.hypot(best.dx - spot.dx, best.dy - spot.dy)) current = i
    })
    return ranked[(current + 1) % ranked.length]!
  }, [])

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      autoTone: () => {
        const base = pickBase()
        return base ? computeAutoTone(base, latestRef.current.edits) : null
      },
      autoWhiteBalance: () => {
        const base = pickBase()
        return base ? computeAutoWhiteBalance(base) : null
      },
      healSource: findHealSource,
      upright: (mode) => {
        const source = sourceRef.current
        return source ? analyzeUpright(source, latestRef.current.edits, mode) : null
      },
      autoChromaticAberration: () => {
        const source = sourceRef.current
        return source ? analyzeChromaticAberration(source, latestRef.current.edits) : null
      },
    }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, findHealSource])

  const toggleBackground = useCallback(() => {
    setBackground((prev) => {
      const next = prev === 'black' ? 'white' : 'black'
      try {
        localStorage.setItem(BACKGROUND_KEY, next)
      } catch {
        // Storage unavailable — keep the choice for this session only.
      }
      return next
    })
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (windowFill || !nativeFullscreen) {
      setWindowFill((on) => !on)
      return
    }
    const doc = document as WebkitFullscreenDocument
    if (fullscreenElement()) {
      if (document.exitFullscreen) void document.exitFullscreen()
      else doc.webkitExitFullscreen?.()
      return
    }
    const root = rootRef.current as WebkitFullscreenElement | null
    if (!root) return
    if (root.requestFullscreen) {
      // Refused (an iframe without permission, say): fill the window instead.
      root.requestFullscreen().catch(() => setWindowFill(true))
    } else if (root.webkitRequestFullscreen) {
      root.webkitRequestFullscreen()
    } else {
      setWindowFill(true)
    }
  }, [windowFill])

  useEffect(() => {
    if (!nativeFullscreen) return
    const onChange = () => setNativeOn(fullscreenElement() === rootRef.current)
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  // Without the browser's fullscreen, Esc leaves the filled window, as it would leave real fullscreen.
  useEffect(() => {
    if (!windowFill) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWindowFill(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [windowFill])

  useEffect(() => {
    if (!src) return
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
      const key = e.key.toLowerCase()
      if (key === 'f') {
        e.preventDefault()
        toggleFullscreen()
      } else if (key === 'b') {
        e.preventDefault()
        toggleBackground()
      } else if (key === 'y') {
        e.preventDefault()
        onToggleSplit?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [src, toggleFullscreen, toggleBackground, onToggleSplit])

  useEffect(() => {
    window.clearTimeout(idleTimerRef.current)
    if (scrubbing) return
    idleTimerRef.current = window.setTimeout(() => setMaxEdge(PREVIEW_IDLE), 180)
    return () => window.clearTimeout(idleTimerRef.current)
  }, [scrubbing, edits])

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width, height } = entry.contentRect
      setViewportSize({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [src])

  useEffect(() => {
    if (!src) {
      sourceRef.current = null
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx?.clearRect(0, 0, canvas.width, canvas.height)
        canvas.width = 0
        canvas.height = 0
      }
      return
    }

    let cancelled = false
    sourceRef.current = null
    if (failedSrcs.current.has(src)) {
      setLoadErrorSrc(src)
      return
    }
    // Rendering happens in the effect below once the source is ready.
    const showSource = (source: RenderSource) => {
      if (cancelled) return
      sourceRef.current = source
      // Every decode of this photo (preview, export) shares one background cutout.
      setSourceKey(source, src)
      setSourceVersion((v) => v + 1)
      setSourceDims(sourceSize(source))
      setLoadErrorSrc((current) => (current === src ? null : current))
      setReadySrc(src)
    }
    const loadImage = () => decodeObjectUrl(src).then((img) => showSource(img))
    const fail = () => {
      if (cancelled) return
      failedSrcs.current.add(src)
      setLoadErrorSrc(src)
    }

    if (rawFile) {
      loadRawPreview(rawFile)
        .then(showSource)
        // LibRaw could not develop this file: fall back to the embedded JPEG once.
        .catch(() => loadImage())
        .catch(fail)
    } else {
      loadImage().catch(fail)
    }

    return () => {
      cancelled = true
    }
  }, [src, rawKey])

  useEffect(() => {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => void renderNow())
    return () => cancelAnimationFrame(frameRef.current)
  }, [renderEdits, src, sourceVersion, aiVersion, maxEdge, compareMode, showClipping, splitActive, onHistogram, renderNow, logoTick])

  // Fill any "remove" spot that has no inpainted patch yet (new, resized, or after a reload).
  useEffect(() => {
    const source = sourceRef.current
    if (!source || !edits.heal.some((s) => s.mode === 'remove')) return
    // Failures surface through the model status in the Retouch panel.
    ensurePatches(source, edits.heal).catch(() => {})
  }, [edits.heal, sourceVersion, aiVersion])

  // Background modes and "Subject" masks need the photo's subject: find it once.
  const wantsCutout = needsCutout(edits)
  useEffect(() => {
    const source = sourceRef.current
    if (!source || !wantsCutout) return
    ensureCutout(source).catch(() => {})
  }, [wantsCutout, sourceVersion, aiVersion])

  // The lens blur needs the photo's depth: estimate it once.
  const wantsDepth = needsDepth(edits)
  useEffect(() => {
    const source = sourceRef.current
    if (!source || !wantsDepth) return
    // Failures surface through the model status in the Retouch panel.
    ensureDepth(source).catch(() => {})
  }, [wantsDepth, sourceVersion, aiVersion])

  // Red mask tint: a small grid of the selected mask's weights, scaled up by CSS.
  useEffect(() => {
    const canvas = tintRef.current
    if (!canvas) return
    if (!maskTint || contentSize.w === 0) {
      canvas.width = 0
      canvas.height = 0
      return
    }
    const scale = 360 / Math.max(contentSize.w, contentSize.h)
    const w = Math.max(1, Math.round(contentSize.w * scale))
    const h = Math.max(1, Math.round(contentSize.h * scale))
    // Range refinements need the photo's colours: sample the rendered frame down to the tint grid.
    let pixels: Uint8ClampedArray | undefined
    const frame = canvasRef.current
    if (isRangeActive(maskTint.range) && frame && frame.width > 0) {
      const sampler = document.createElement('canvas')
      sampler.width = w
      sampler.height = h
      const sctx = sampler.getContext('2d', { willReadFrequently: true })
      if (sctx) {
        sctx.drawImage(frame, 0, 0, w, h)
        pixels = sctx.getImageData(0, 0, w, h).data
      }
    }
    const weights = computeMaskPreview(
      maskTint,
      w,
      h,
      contentSize.w,
      contentSize.h,
      renderedBase?.subjectMask,
      pixels,
    )
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const img = ctx.createImageData(w, h)
    for (let k = 0, i = 0; k < weights.length; k++, i += 4) {
      img.data[i] = 255
      img.data[i + 1] = 48
      img.data[i + 2] = 64
      img.data[i + 3] = weights[k]! * 150
    }
    ctx.putImageData(img, 0, 0)
  }, [maskTint, contentSize.w, contentSize.h, renderedBase])

  useEffect(() => {
    const el = viewportRef.current
    if (!el || !src) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const factor = e.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP
      applyZoom(
        viewRef.current.zoom * factor,
        e.clientX - rect.left,
        e.clientY - rect.top,
      )
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [src, applyZoom])

  const localPoint = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const startPinch = () => {
    const [a, b] = [...pointersRef.current.values()]
    if (!a || !b) return
    dragRef.current = null
    pinchRef.current = {
      dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      zoom: viewRef.current.zoom,
      pan: viewRef.current.pan,
    }
  }

  const startDrag = (pointerId: number, clientX: number, clientY: number) => {
    const { pan: current } = viewRef.current
    dragRef.current = { pointerId, startX: clientX, startY: clientY, originX: current.x, originY: current.y }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !src) return
    if (onPickWhiteBalance) {
      const base = pickBase()
      const rect = e.currentTarget.getBoundingClientRect()
      const x = Math.floor((e.clientX - rect.left - tx) / scale)
      const y = Math.floor((e.clientY - rect.top - ty) / scale)
      if (base && x >= 0 && y >= 0 && x < base.width && y < base.height) {
        onPickWhiteBalance(whiteBalanceForNeutral(sampleBaseLinear(base, x, y)))
      }
      return
    }
    pointersRef.current.set(e.pointerId, localPoint(e))
    e.currentTarget.setPointerCapture(e.pointerId)
    if (pointersRef.current.size === 2) {
      cancelHold()
      startPinch()
      lastTapRef.current = null
    } else if (pointersRef.current.size === 1) {
      startDrag(e.pointerId, e.clientX, e.clientY)
      if (e.pointerType === 'touch' && !compareMode && !cropActive && !maskOverlay && !healOverlay && !refineOverlay && !focusOverlay && !liquifyOverlay) {
        const hold = { timer: 0, x: e.clientX, y: e.clientY, fired: false }
        hold.timer = window.setTimeout(() => {
          hold.fired = true
          navigator.vibrate?.(8)
          trackToolUsed('compare')
          setHolding(true)
        }, HOLD_MS)
        holdRef.current = hold
      }
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, localPoint(e))

    const pinch = pinchRef.current
    if (pinch) {
      const [a, b] = [...pointersRef.current.values()]
      if (!a || !b) return
      const view = viewRef.current
      const z = clamp((pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / pinch.dist, MIN_ZOOM, MAX_ZOOM)
      const zoomed = panAfterZoom({
        prevZoom: pinch.zoom,
        nextZoom: z,
        prevPan: pinch.pan,
        content: view.content,
        viewport: view.viewport,
        anchorX: pinch.mid.x,
        anchorY: pinch.mid.y,
      })
      setZoom(z)
      setPan({
        x: zoomed.x + (a.x + b.x) / 2 - pinch.mid.x,
        y: zoomed.y + (a.y + b.y) / 2 - pinch.mid.y,
      })
      return
    }

    const hold = holdRef.current
    if (hold) {
      // Holding shows the before view; moving first means the finger wants to pan.
      if (hold.fired) return
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) cancelHold()
    }

    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    setPan({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    })
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.delete(e.pointerId)) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    const held = holdRef.current?.fired ?? false
    cancelHold()
    if (held) {
      dragRef.current = null
      lastTapRef.current = null
      return
    }

    if (pinchRef.current) {
      // Lifting one finger of a pinch keeps panning with the other.
      pinchRef.current = null
      const [rest] = [...pointersRef.current.entries()]
      if (rest) {
        const rect = e.currentTarget.getBoundingClientRect()
        startDrag(rest[0], rest[1].x + rect.left, rest[1].y + rect.top)
      }
      return
    }

    const drag = dragRef.current
    dragRef.current = null
    // Browsers don't reliably synthesize dblclick for touch, so detect a double tap here.
    if (e.pointerType !== 'touch' || e.type === 'pointercancel' || !drag) return
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) return
    const now = e.timeStamp
    const last = lastTapRef.current
    if (last && now - last.time < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) {
      lastTapRef.current = null
      const point = localPoint(e)
      toggleZoom(point.x, point.y)
    } else {
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY }
    }
  }

  // Fit ↔ 100%: zooms in around the given point, or back out to fit.
  const toggleZoom = (anchorX: number, anchorY: number) => {
    const view = viewRef.current
    const fitted =
      Math.abs(view.zoom - 1) < 0.02 &&
      Math.abs(view.pan.x) < 1 &&
      Math.abs(view.pan.y) < 1
    if (fitted) {
      const fit = fitScaleFor(view.content, view.viewport)
      applyZoom(fit > 0 ? 1 / fit : 1, anchorX, anchorY)
    } else {
      resetView()
    }
  }

  const onDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    // Touch double taps are handled in onPointerUp.
    if (coarsePointer) return
    const rect = e.currentTarget.getBoundingClientRect()
    toggleZoom(e.clientX - rect.left, e.clientY - rect.top)
  }

  if (!src) {
    return (
      <div className="preview preview--empty">
        <div className="preview__empty-brand">
          <AppMark />
          <span className="preview__empty-name">Lightframes</span>
        </div>
        <h1 className="preview__empty-title">{copy.empty.title}</h1>
        <p className="preview__empty-copy">{rawIntent ? copy.empty.rawCopy : copy.empty.copy}</p>
        <ul className="preview__empty-features">
          {copy.empty.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
        <div className="preview__empty-actions">
          {onOpen && (
            <button
              type="button"
              className="btn btn--accent btn--lg"
              title={copy.toolbar.openTitle}
              onClick={(e) => onOpen({ folder: e.altKey })}
            >
              {rawIntent ? copy.empty.openRaw : copy.empty.openPhotos}
            </button>
          )}
          {/* One row on phones; flows inline with Open on wider screens. */}
          <div className="preview__empty-secondary">
            {onOpenSamples && (
              <button type="button" className="btn btn--lg" aria-label={copy.empty.trySamples} onClick={onOpenSamples}>
                <span className="preview__label-long">{copy.empty.trySamples}</span>
                <span className="preview__label-short">{copy.empty.trySamplesShort}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--lg preview__empty-demo"
              onClick={() => setDemoOpen(true)}
            >
              <span aria-hidden="true" className="preview__empty-play">▶</span> {copy.empty.watchDemo}
            </button>
          </div>
        </div>
        {onOpen && <p className="preview__empty-drop">{copy.empty.dropHint}</p>}
        {onOpenSample && (
          <ul className="preview__samples" aria-label={copy.empty.samplesLabel}>
            {copy.empty.samples.map((sample) => (
              <li key={sample.file}>
                <button
                  type="button"
                  className="preview__sample"
                  aria-label={copy.empty.openSample(sample.name)}
                  onClick={() => onOpenSample(sample.file)}
                >
                  {/* A small WebP thumb, not the full photo: this grid is the page's largest paint. */}
                  <img
                    src={sampleThumb(sample.file)}
                    alt=""
                    width={240}
                    height={160}
                    fetchPriority="high"
                    draggable={false}
                  />
                  <span>{sample.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="preview__empty-note">
          <PrivacyBadge label={copy.empty.nothingUploaded} align="center" />
          <InstallButton />
          {/* Larger screens have these at the foot of the right column. */}
          {phone && (
            <>
              <GithubStar />
              <DonateButton />
            </>
          )}
        </p>
        <DemoVideoDialog open={demoOpen} onClose={() => setDemoOpen(false)} />
      </div>
    )
  }

  const zoomPercent = Math.round(zoom * 100)
  // Spots and cutout fixes are painted over the liquified photo but stored before liquify: map through it.
  const retouchGeometry = sourceDims && {
    width: sourceDims.w,
    height: sourceDims.h,
    rotate: renderEdits.rotate,
    crop: renderEdits.crop,
    lens: renderEdits.lens,
    transform: renderEdits.transform,
    liquify: healOverlay || refineOverlay || focusOverlay ? liquifyField(renderEdits.liquify, sourceDims.w, sourceDims.h) : null,
  }
  const overlayFrame = {
    left: tx,
    top: ty,
    width: contentSize.w * scale,
    height: contentSize.h * scale,
  }
  const splitX = tx + splitPos * contentSize.w * scale
  const holdingBefore = holding && beforeBase !== null && beforeBase === renderedBase

  return (
    <div
      ref={rootRef}
      className={`preview preview--bg-${background}${fullscreen ? ' preview--fullscreen' : ''}${windowFill ? ' preview--window-fill' : ''}`}
    >
      {loadError ? (
        <div className="preview__badge preview__badge--error">{copy.preview.couldNotShow}</div>
      ) : developingRaw ? (
        <div className="preview__badge">{copy.preview.developingRaw}</div>
      ) : (
        (compareMode || holdingBefore) && <div className="preview__badge">{copy.preview.before}</div>
      )}
      {onPickWhiteBalance && (
        <div className="preview__badge preview__badge--tool">
          {coarsePointer ? copy.preview.pickCoarse : copy.preview.pickFine}
        </div>
      )}
      <div
        ref={viewportRef}
        className={onPickWhiteBalance ? 'preview__viewport preview__viewport--picker' : 'preview__viewport'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      >
        <div
          className="preview__world"
          style={{
            width: contentSize.w || undefined,
            height: contentSize.h || undefined,
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          }}
        >
          {/* Stays mounted so the unedited render survives between split and hold views. */}
          <canvas
            ref={beforeRef}
            className="preview__canvas preview__canvas--before"
            aria-hidden="true"
            hidden={!splitActive && !holdingBefore}
          />
          <canvas
            ref={canvasRef}
            className={
              edits.background.mode === 'transparent' && !compareMode
                ? 'preview__canvas preview__canvas--cutout'
                : 'preview__canvas'
            }
            aria-label={name ?? t('Preview')}
            style={
              holdingBefore
                ? { opacity: 0 }
                : splitActive
                  ? { clipPath: `inset(0 0 0 ${splitPos * 100}%)` }
                  : undefined
            }
          />
          <canvas
            ref={clipRef}
            className="preview__clip"
            aria-hidden="true"
          />
          <canvas ref={tintRef} className="preview__tint" aria-hidden="true" />
          {showGrid && <div className="preview__grid" aria-hidden="true" />}
        </div>
        {splitActive && contentSize.w > 0 && (
          <div
            className="split-divider"
            style={{ left: splitX, top: overlayFrame.top, height: overlayFrame.height }}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId) || overlayFrame.width <= 0) return
              const rect = viewportRef.current?.getBoundingClientRect()
              if (!rect) return
              setSplitPos(clamp((e.clientX - rect.left - tx) / overlayFrame.width, 0, 1))
            }}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <span className="split-divider__label split-divider__label--before">{copy.preview.before}</span>
            <span className="split-divider__label split-divider__label--after">{copy.preview.after}</span>
            <span className="split-divider__grip" aria-hidden="true" />
          </div>
        )}
        {cropOverlay && contentSize.w > 0 && (
          <CropOverlay frame={overlayFrame} config={cropOverlay} />
        )}
        {maskOverlay && !compareMode && !onPickWhiteBalance && contentSize.w > 0 && (
          <MaskOverlay frame={overlayFrame} config={maskOverlay} />
        )}
        {refineOverlay && retouchGeometry && !compareMode && !onPickWhiteBalance && contentSize.w > 0 && (
          <RefineOverlay frame={overlayFrame} geometry={retouchGeometry} config={refineOverlay} />
        )}
        {focusOverlay && !refineOverlay && retouchGeometry && !compareMode && !onPickWhiteBalance && contentSize.w > 0 && (
          <FocusOverlay frame={overlayFrame} geometry={retouchGeometry} config={focusOverlay} />
        )}
        {healOverlay && !refineOverlay && !focusOverlay && retouchGeometry && !compareMode && !onPickWhiteBalance && contentSize.w > 0 && (
          <HealOverlay
            frame={overlayFrame}
            viewport={viewportSize}
            geometry={retouchGeometry}
            config={healOverlay}
            pickSource={findHealSource}
          />
        )}
        {denoiseOverlay &&
          !cropOverlay &&
          !maskOverlay &&
          !healOverlay &&
          !refineOverlay &&
          !focusOverlay &&
          !liquifyOverlay &&
          !compareMode &&
          !holdingBefore &&
          !onPickWhiteBalance &&
          contentSize.w > 0 && (
            <DenoiseOverlay frame={overlayFrame} config={denoiseOverlay} clipLeft={splitActive ? splitPos : 0} />
          )}
        {liquifyOverlay && sourceDims && !compareMode && !onPickWhiteBalance && contentSize.w > 0 && (
          <LiquifyOverlay
            frame={overlayFrame}
            viewport={viewportSize}
            geometry={{
              width: sourceDims.w,
              height: sourceDims.h,
              rotate: renderEdits.rotate,
              crop: renderEdits.crop,
              lens: renderEdits.lens,
              transform: renderEdits.transform,
            }}
            config={liquifyOverlay}
          />
        )}
      </div>

      <div className="preview__controls" role="toolbar" aria-label={t('View and rotate')}>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon preview__ctl--secondary"
          disabled={!onRotate}
          onClick={() => onRotate?.(stepRotate(edits.rotate ?? 0, -90))}
          title={t('Rotate left')}
          aria-label={t('Rotate left')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M2.5 12a9.5 9.5 0 1 0 3.2-7.1"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M2.5 5.5v4.2h4.2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon preview__ctl--secondary"
          disabled={!onRotate}
          onClick={() => onRotate?.(stepRotate(edits.rotate ?? 0, 90))}
          title={t('Rotate right')}
          aria-label={t('Rotate right')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21.5 12a9.5 9.5 0 1 1-3.2-7.1"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M21.5 5.5v4.2h-4.2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="preview__controls-sep preview__ctl--secondary" aria-hidden="true" />
        <button
          type="button"
          className="btn btn--ghost btn--sm preview__ctl--secondary"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          aria-label={t('Zoom out')}
        >
          −
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm preview__zoom-label"
          onClick={resetView}
          title={t('Fit to view')}
        >
          {zoomPercent}%
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm preview__ctl--secondary"
          onClick={() => zoomBy(ZOOM_STEP)}
          aria-label={t('Zoom in')}
        >
          +
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm preview__ctl--secondary"
          onClick={resetView}
          title={t('Fit entire image')}
        >
          {t('Fit')}
        </button>
        <span className="preview__controls-sep" aria-hidden="true" />
        <button
          type="button"
          className={splitActive ? 'btn btn--ghost btn--sm btn--icon btn--on' : 'btn btn--ghost btn--sm btn--icon'}
          onClick={onToggleSplit}
          disabled={!onToggleSplit || cropActive}
          title={t('Before / after split (Y)')}
          aria-label={t('Before / after split')}
          aria-pressed={splitActive}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
            <path d="M12 4v16" stroke="currentColor" strokeWidth="2" />
            <path d="M3 4h9v16H5a2 2 0 0 1-2-2V4Z" fill="currentColor" opacity="0.35" />
          </svg>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          onClick={toggleBackground}
          title={t('Background: {color} (B)').replace('{color}', background === 'black' ? t('black') : t('white'))}
          aria-label={background === 'black' ? t('Switch to white background') : t('Switch to black background')}
        >
          <span
            className={`preview__bg-swatch preview__bg-swatch--${background}`}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon"
          onClick={toggleFullscreen}
          title={fullscreen ? t('Exit full screen (F / Esc)') : t('Full screen (F)')}
          aria-label={fullscreen ? t('Exit full screen') : t('Full screen')}
          aria-pressed={fullscreen}
        >
          {fullscreen ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
        <span className="preview__controls-sep" aria-hidden="true" />
        <PrivacyBadge />
      </div>
    </div>
  )
}
