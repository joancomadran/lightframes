import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { CreatorFab, CreatorPromo } from './components/CreatorPromo'
import { AdjustmentsPanel } from './components/AdjustmentsPanel'
import { BackgroundPanel } from './components/BackgroundPanel'
import { LensBlurPanel } from './components/LensBlurPanel'
import { CarouselStudio } from './components/CarouselStudio'
import { CollageStudio } from './components/CollageStudio'
import { ColorPanel } from './components/ColorPanel'
import { CropPanel } from './components/CropPanel'
import { GeometryPanel } from './components/GeometryPanel'
import { EffectsPanel } from './components/EffectsPanel'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ExportDialog } from './components/ExportDialog'
import { InfoTip } from './components/InfoTip'
import { DenoisePanel } from './components/DenoisePanel'
import { openProDialog, usePro } from './hooks/usePro'
import { FREE_UPSCALE } from './lib/pro'
import { ProBadge, ProDialog } from './components/ProDialog'
import { FilmPackDialog } from './components/FilmPackDialog'
import { openFilmPackDialog } from './hooks/useFilmPack'
import { isFilmPackPreset } from './lib/filmPackPresets'
import { preloadDenoiser } from './lib/denoise'
import {
  currentDenoisePending,
  currentDenoisePreview,
  getDenoisePreview,
  refreshDenoisePreview,
  subscribeDenoisePreview,
} from './lib/denoisePreview'
import { preloadModel } from './lib/ai'
import { ExportHandoffBar } from './components/ExportHandoff'
import { Filmstrip } from './components/Filmstrip'
import { ContinueCard } from './components/ContinueCard'
import { GuidedFirstStep } from './components/GuidedFirstStep'
import { CreatorHint } from './components/CreatorHint'
import { CoffeeTip } from './components/CoffeeTip'
import { WelcomeCapture } from './components/WelcomeCapture'
import { PostExportInstall } from './components/PostExportInstall'
import { SavedNotice } from './components/SavedNotice'
import { DonateButton } from './components/DonateButton'
import { FeedbackDialog, FeedbackLink } from './components/FeedbackDialog'
import { GithubStar } from './components/GithubStar'
import type { HealTool } from './components/HealOverlay'
import type { RefineTool } from './components/RefineOverlay'
import { HealPanel } from './components/HealPanel'
import { HistogramPanel } from './components/HistogramPanel'
import type { LiquifyTool } from './components/LiquifyOverlay'
import { LiquifyPanel } from './components/LiquifyPanel'
import { LocalAdjustPanel } from './components/LocalAdjustPanel'
import type { BrushSettings } from './components/MaskOverlay'
import { PanelIcon } from './components/PanelIcon'
import { PasteDialog } from './components/PasteDialog'
import { HistogramIcon, PhoneDock, PhoneSheetHead, RESET_ICON } from './components/PhoneDock'
import { isPanelEdited, panelResetPatch } from './lib/panelReset'
import { Section, Sections } from './components/PanelSections'
import { SheetTabsContext } from './hooks/usePhoneSheet'
import { PresetsPanel } from './components/PresetsPanel'
import { PreviewCanvas, type PreviewApi } from './components/PreviewCanvas'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { StarNudge } from './components/StarNudge'
import { SurveyDialog } from './components/SurveyDialog'
import { UpdateBanner } from './components/UpdateBanner'
import { APP_VERSION } from './lib/appUpdate'
import { Toast } from './components/Toast'
import { ToneCurvePanel } from './components/ToneCurvePanel'
import { Toolbar } from './components/Toolbar'
import { PANELS, useEditorSession, type PanelId } from './hooks/useEditorSession'
import type { ParallaxStudioApi } from './components/ParallaxStudio'
import { useEditorLang } from './hooks/useEditorLang'
import { PHONE_QUERY, useMediaQuery } from './hooks/useMediaQuery'
import { useSheetSwipe } from './hooks/useSheetSwipe'
import type { StudioApi, StudioFormat } from './hooks/useStudio'
import { createCarouselDoc, type CarouselDoc } from './lib/carousel'
import { createCollageDoc, type CollageDoc } from './lib/collage'
import { createDesignDoc, loadDesignDoc, saveDesignDoc, type DesignDoc } from './lib/design'
import { trackToolUsed } from './lib/analytics'
import { dismissGuidedStep, shouldShowGuidedStep, subscribeGuidedExport } from './lib/guidedStep'
import { aspectRatioFor, fitCropInImage, type FrameSize } from './lib/crop'
import type { ClippingStats, HistogramBins } from './lib/histogram'
import { dragHasFiles, isSamplePhoto } from './lib/files'
import { isRawFile } from './lib/rawDecode'
import {
  DEFAULT_EDITS,
  createDefaultLens,
  createDefaultTransform,
  type HealSpot,
  type LiquifyStroke,
  type UprightMode,
} from './types/edits'

export type AppMode = 'edit' | 'collage' | 'design' | 'parallax'

const SKIP_REMOVE_CONFIRM_KEY = 'lightframes:skip-remove-confirm'

/** True once someone ticked “Don't ask again” when removing a photo. */
function skipsRemoveConfirm(): boolean {
  try {
    return localStorage.getItem(SKIP_REMOVE_CONFIRM_KEY) === '1'
  } catch {
    return false
  }
}

function skipRemoveConfirm(): void {
  try {
    localStorage.setItem(SKIP_REMOVE_CONFIRM_KEY, '1')
  } catch {
    // Storage unavailable: the dialog keeps asking.
  }
}

const ParallaxStudio = lazy(() =>
  import('./components/ParallaxStudio').then((mod) => ({ default: mod.ParallaxStudio })),
)

// The Text studio and its fonts load on first use.
const DesignStudio = lazy(() => import('./components/DesignStudio').then((mod) => ({ default: mod.DesignStudio })))

const HISTOGRAM_KEY = 'lightframes:phone-histogram'

function loadHistogramHidden(): boolean {
  try {
    return localStorage.getItem(HISTOGRAM_KEY) === 'hidden'
  } catch {
    return false
  }
}

export default function App() {
  const { copy, t } = useEditorLang()
  const [mode, setMode] = useState<AppMode>('edit')
  const modeRef = useRef(mode)
  useEffect(() => {
    modeRef.current = mode
  })
  const session = useEditorSession({ keyboard: mode === 'edit' })
  const creator = usePro()
  const { sessionReady, restoredStudio, rememberStudio } = session
  const photoCount = session.photos.length
  const [collage, setCollage] = useState<CollageDoc | null>(null)
  const [carousel, setCarousel] = useState<CarouselDoc | null>(null)
  const [studioFormat, setStudioFormat] = useState<StudioFormat>('collage')
  const [studioReady, setStudioReady] = useState(false)
  const sawPhotos = useRef(false)
  const studioApi = useRef<StudioApi | null>(null)
  const parallaxApi = useRef<ParallaxStudioApi | null>(null)
  const designApi = useRef<StudioApi | null>(null)
  const [design, setDesign] = useState<DesignDoc | null>(loadDesignDoc)
  const canEdit = Boolean(session.activePhoto)
  const edits = session.activePhoto?.edits ?? DEFAULT_EDITS
  const [histogram, setHistogram] = useState<{
    bins: HistogramBins
    clipping: ClippingStats
  } | null>(null)
  const [scrubbing, setScrubbing] = useState(false)
  const [cropAspect, setCropAspect] = useState({ id: 'free', flipped: false })
  const [frameSize, setFrameSize] = useState<FrameSize | null>(null)
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null)
  const [pickingWhiteBalance, setPickingWhiteBalance] = useState(false)
  const [showMaskTint, setShowMaskTint] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  // Bumped to reopen the export dialog with options set from outside it (Retouch > Upscale).
  const [exportDialogKey, setExportDialogKey] = useState(0)
  const [clearOpen, setClearOpen] = useState(false)
  const closeClear = useCallback(() => setClearOpen(false), [])
  // Photos waiting for confirmation before they leave the workspace.
  const [removeIds, setRemoveIds] = useState<string[] | null>(null)
  const closeRemove = useCallback(() => setRemoveIds(null), [])
  const removeNow = (ids: string[]) => {
    if (ids.length >= session.photos.length) {
      setCollage(null)
      setCarousel(null)
    }
    session.removePhotos(ids)
  }
  /** The clicked photo, or the whole selection when it is part of one. */
  const requestRemove = (id?: string) => {
    const selected = session.selectedIds
    const target = id ?? session.activeId
    if (!target) return
    const ids = selected.length > 1 && selected.includes(target) ? selected : [target]
    if (skipsRemoveConfirm()) removeNow(ids)
    else setRemoveIds(ids)
  }
  const requestRemoveRef = useRef(requestRemove)
  requestRemoveRef.current = requestRemove
  const [brush, setBrush] = useState<BrushSettings>({ size: 0.05, feather: 0.6, flow: 1, erase: false })
  const [healTool, setHealTool] = useState<HealTool>({ mode: 'heal', size: 0.015, feather: 0.3, opacity: 1 })
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null)
  const [showSpots, setShowSpots] = useState(true)
  const [refineTool, setRefineTool] = useState<RefineTool | null>(null)
  const [liquifyTool, setLiquifyTool] = useState<LiquifyTool>({ mode: 'push', size: 0.08, strength: 0.5 })
  /** The strokes before the one being painted. */
  const liquifyBase = useRef<LiquifyStroke[]>([])
  // The refine brush only makes sense while the background is being replaced.
  const refining =
    canEdit && session.panelFocus === 'heal' && edits.background.mode !== 'original' ? refineTool : null
  const [pickingFocusRaw, setPickingFocus] = useState(false)
  const denoiseState = useSyncExternalStore(subscribeDenoisePreview, getDenoisePreview, getDenoisePreview)
  // Shown on the photo only while it matches the photo and edits it was made from.
  const denoisePreview = canEdit ? currentDenoisePreview(denoiseState, session.activePhoto) : null
  // A run after an edit shows the photo as it is meanwhile, not a loader over it.
  const denoisePending =
    canEdit && !denoiseState.quiet ? currentDenoisePending(denoiseState, session.activePhoto) : null
  // Applied noise reduction stays on through edits: it runs again once they rest.
  const denoisePhoto = canEdit ? (session.activePhoto ?? null) : null
  useEffect(() => {
    refreshDenoisePreview(denoisePhoto)
  }, [denoisePhoto, denoisePhoto?.edits, denoiseState.applied, denoiseState.strength, denoiseState.failed])
  // Picking the lens blur focus only makes sense while its tool is open and the blur is on.
  const pickingFocus =
    pickingFocusRaw && canEdit && session.panelFocus === 'heal' && Boolean(edits.lensBlur && edits.lensBlur.amount > 0)
  const toggleSpots = useCallback(() => setShowSpots((v) => !v), [])
  // The brush shows at its size on the photo while the size slider moves, then fades out.
  const [sizePreview, setSizePreview] = useState(false)
  const sizePreviewTimer = useRef(0)
  const previewBrushSize = useCallback(() => {
    setSizePreview(true)
    window.clearTimeout(sizePreviewTimer.current)
    sizePreviewTimer.current = window.setTimeout(() => setSizePreview(false), 700)
  }, [])
  const previewApi = useRef<PreviewApi | null>(null)
  const phone = useMediaQuery(PHONE_QUERY)
  // Phones: the sheet head holds the open tool's section tabs.
  const [sheetTabSlot, setSheetTabSlot] = useState<HTMLElement | null>(null)
  const sheetTabs = useMemo(() => (phone ? { slot: sheetTabSlot } : null), [phone, sheetTabSlot])
  const guidedAllowed = useSyncExternalStore(subscribeGuidedExport, shouldShowGuidedStep, () => true)
  const [guidedSkipped, setGuidedSkipped] = useState(false)
  const [photosTrayOpen, setPhotosTrayOpen] = useState(false)
  // Phones keep the photo full-size until a tool is picked from the floating menu; its panel then
  // opens as a sheet under the photo and can be closed again.
  const [sheetCollapsed, setSheetCollapsed] = useState(true)
  const sheetOpen = !phone || !sheetCollapsed
  // Single-photo edit only. Step aside while a tool needs the canvas or the phone sheet is open.
  const guidedConcealed =
    photosTrayOpen ||
    (phone && sheetOpen) ||
    session.panelFocus === 'crop' ||
    session.panelFocus === 'heal' ||
    session.panelFocus === 'liquify' ||
    session.panelFocus === 'local'
  const showGuided = mode === 'edit' && canEdit && guidedAllowed && !guidedSkipped
  // Any panel change (tab, shortcut, mask added…) unfolds the sheet again.
  const [sheetPanel, setSheetPanel] = useState(session.panelFocus)
  if (sheetPanel !== session.panelFocus) {
    setSheetPanel(session.panelFocus)
    setSheetCollapsed(false)
  }
  const sheetSwipe = useSheetSwipe(sheetOpen, setSheetCollapsed)
  // Phones float the histogram over the photo; hidden, it waits in the tools menu.
  const [histogramHidden, setHistogramHidden] = useState(loadHistogramHidden)
  const changeHistogramHidden = (hidden: boolean) => {
    setHistogramHidden(hidden)
    try {
      localStorage.setItem(HISTOGRAM_KEY, hidden ? 'hidden' : 'shown')
    } catch {
      // Storage unavailable — keep the choice for this session only.
    }
  }
  const swipe = phone ? sheetSwipe.handlers : undefined
  const tabsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    tabsRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [session.panelFocus, phone])

  // Tools that take over touches on the photo: closing their sheet alone would leave them armed.
  const photoTool =
    session.panelFocus === 'heal' ||
    session.panelFocus === 'liquify' ||
    session.panelFocus === 'local' ||
    (session.panelFocus === 'crop' && session.cropMode)
  // Plain panels close from their sheet; these also need a way out once it is folded.
  const exitTool = () => {
    session.setCropMode(false)
    session.setPanelFocus('adjust')
    // Keep the sheet folded: the panel change would otherwise unfold it again.
    setSheetPanel('adjust')
    setSheetCollapsed(true)
  }

  const selectPanel = (id: PanelId) => {
    if (phone) setSheetCollapsed(false)
    session.setPanelFocus(id)
    if (id === 'crop') session.setCropMode(true)
  }

  // Select a mask as soon as it is added; fall back to the last one if the selection disappears.
  const maskIds = edits.localAdjustments.map((r) => r.id)
  const maskKey = maskIds.join('|')
  const prevMaskIds = useRef<string[]>(maskIds)
  useEffect(() => {
    const prev = prevMaskIds.current
    prevMaskIds.current = maskIds
    const added = maskIds.find((id) => !prev.includes(id))
    if (added) setSelectedMaskId(added)
    else if (!selectedMaskId || !maskIds.includes(selectedMaskId)) {
      setSelectedMaskId(maskIds[maskIds.length - 1] ?? null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maskKey])
  const selectedMask = edits.localAdjustments.find((m) => m.id === selectedMaskId) ?? null
  const selectedSpot = edits.heal.some((s) => s.id === selectedSpotId) ? selectedSpotId : null

  // Every tool can go back to where the photo started. Presets touch everything, so theirs removes the look.
  const focus = session.panelFocus
  const toolReset = {
    label: copy.panels.resetTool(copy.panels[focus]),
    disabled:
      !canEdit || (focus === 'presets' ? session.selectedPresetId == null : !isPanelEdited(focus, edits)),
    onReset: () => {
      if (focus === 'presets') {
        session.removePreset()
        return
      }
      session.updateEdits(panelResetPatch(focus), { commit: true })
      if (focus === 'crop') setCropAspect({ id: 'free', flipped: false })
    },
  }

  const setHeal = (heal: HealSpot[], opts?: { commit?: boolean }) => session.updateEdits({ heal }, opts)
  const updateSpot = (id: string, patch: Partial<HealSpot>, opts?: { commit?: boolean }) => {
    const spot = edits.heal.find((s) => s.id === id)
    if (!spot) return
    let next = { ...spot, ...patch, id }
    // A removal has no source to copy from: switching it to heal / clone needs one.
    if (spot.mode === 'remove' && next.mode !== 'remove') {
      next = { ...next, ...previewApi.current?.healSource(next) }
    }
    setHeal(
      edits.heal.map((s) => (s.id === id ? next : s)),
      opts,
    )
  }
  const removeSpot = (id: string) => setHeal(edits.heal.filter((s) => s.id !== id), { commit: true })
  const newSpotSource = (id: string) => {
    const spot = edits.heal.find((s) => s.id === id)
    const source = spot ? previewApi.current?.healSource(spot, true) : null
    if (source) updateSpot(id, source, { commit: true })
  }

  const autoTone = () => {
    const values = previewApi.current?.autoTone()
    if (values) session.updateEdits(values, { commit: true })
  }
  const autoWhiteBalance = () => {
    const values = previewApi.current?.autoWhiteBalance()
    if (values) session.updateEdits(values, { commit: true })
  }

  // Upright and the chromatic aberration measure take a moment: show it, then let the button repaint first.
  const [uprightBusy, setUprightBusy] = useState<UprightMode | null>(null)
  const [caBusy, setCaBusy] = useState(false)
  const applyUpright = (mode: UprightMode) => {
    const transform = edits.transform ?? createDefaultTransform()
    if (mode === 'off') {
      session.updateEdits(
        { transform: { ...transform, upright: 'off', uprightAngles: { pitch: 0, yaw: 0, roll: 0 } } },
        { commit: true },
      )
      return
    }
    setUprightBusy(mode)
    window.setTimeout(() => {
      const angles = previewApi.current?.upright(mode) ?? null
      setUprightBusy(null)
      if (!angles) {
        session.showToast(copy.geometry.uprightNone, 'error')
        return
      }
      session.updateEdits({ transform: { ...transform, upright: mode, uprightAngles: angles } }, { commit: true })
      trackToolUsed('upright')
    }, 30)
  }
  const autoChromaticAberration = () => {
    setCaBusy(true)
    window.setTimeout(() => {
      const values = previewApi.current?.autoChromaticAberration() ?? null
      setCaBusy(false)
      if (!values) {
        session.showToast(copy.geometry.caNone, 'error')
        return
      }
      session.updateEdits({ lens: { ...(edits.lens ?? createDefaultLens()), ...values } }, { commit: true })
      session.showToast(copy.geometry.caDone)
    }, 30)
  }

  // App-level keys: W picker, O mask tint, ? shortcuts, Esc cancels the picker.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        e.metaKey ||
        e.ctrlKey ||
        (target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable))
      ) {
        return
      }
      if (modeRef.current !== 'edit') return
      if (e.key === '?') {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
      } else if (e.key === 'Escape') {
        setPickingWhiteBalance(false)
      } else if (e.key.toLowerCase() === 'w' && !e.altKey) {
        e.preventDefault()
        setPickingWhiteBalance((v) => !v)
      } else if (e.key.toLowerCase() === 'o' && !e.altKey) {
        e.preventDefault()
        setShowMaskTint((v) => !v)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !e.altKey && !e.shiftKey) {
        // Panels that use the key themselves (a selected heal spot) mark it handled; they run after us.
        window.setTimeout(() => {
          if (!e.defaultPrevented) requestRemoveRef.current()
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Photos and folders dragged from the desktop open anywhere on the page, in any mode.
  const [draggingFiles, setDraggingFiles] = useState(false)
  const dropRef = useRef(session.handleDrop)
  dropRef.current = session.handleDrop
  useEffect(() => {
    // dragenter / dragleave fire for every element crossed: count them to know when the drag left the page.
    let depth = 0
    const onEnter = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return
      e.preventDefault()
      depth += 1
      setDraggingFiles(true)
    }
    const onOver = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return
      // Without this the browser opens the file in the tab instead of handing it over.
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    const onLeave = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDraggingFiles(false)
    }
    const onDrop = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return
      e.preventDefault()
      depth = 0
      setDraggingFiles(false)
      if (e.dataTransfer) void dropRef.current(e.dataTransfer)
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [])

  // A studio's first visit starts from the filmstrip selection (or the photo being edited).
  const startingPhotos = () => {
    const selected = session.photos.filter((p) => session.selectedIds.includes(p.id)).map((p) => p.id)
    return selected.length > 1 ? selected : session.activeId ? [session.activeId] : []
  }

  const openStudio = (format: StudioFormat) => {
    if (format === 'collage' && !collage) setCollage(createCollageDoc(startingPhotos()))
    if (format === 'carousel' && !carousel) {
      // Carry over the collage's photos when there are some.
      const fromCollage = [
        ...new Set(collage?.slides.flatMap((s) => s.cells.flatMap((c) => (c.photoId ? [c.photoId] : []))) ?? []),
      ]
      setCarousel(
        createCarouselDoc(fromCollage.length > 0 ? fromCollage.slice(0, 9) : startingPhotos(), collage?.aspect ?? '4:5'),
      )
    }
    setStudioFormat(format)
  }

  const changeMode = (next: AppMode) => {
    if (next === 'collage') openStudio(studioFormat)
    if (next === 'parallax') trackToolUsed('parallax')
    setMode(next)
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') !== 'parallax') return
    setMode('parallax')
    params.delete('mode')
    const next = params.toString()
    const path = window.location.pathname
    window.history.replaceState({}, '', next ? `${path}?${next}` : path)
  }, [])

  // A first visit, or one after clearing the workspace, starts on the photo being edited.
  const activePhotoId = session.activePhoto?.id ?? null
  useEffect(() => {
    if (mode === 'design' && !design) setDesign(createDesignDoc(activePhotoId))
  }, [mode, design, activePhotoId])

  // Saved locally a moment after the last change, not on every step of a drag.
  useEffect(() => {
    const timer = window.setTimeout(() => saveDesignDoc(design), 400)
    return () => window.clearTimeout(timer)
  }, [design])

  const updateCollage = useCallback((update: (doc: CollageDoc) => CollageDoc) => {
    trackToolUsed('collage')
    setCollage((doc) => (doc ? update(doc) : doc))
  }, [])

  const updateCarousel = useCallback((update: (doc: CarouselDoc) => CarouselDoc) => {
    trackToolUsed('carousel')
    setCarousel((doc) => (doc ? update(doc) : doc))
  }, [])

  // Layout, including each photo's rotation, comes back with the local session.
  useEffect(() => {
    if (!sessionReady || studioReady) return
    if (restoredStudio?.collage) setCollage(restoredStudio.collage)
    if (restoredStudio?.carousel) setCarousel(restoredStudio.carousel)
    if (restoredStudio?.format) setStudioFormat(restoredStudio.format)
    setStudioReady(true)
  }, [sessionReady, restoredStudio, studioReady])

  useEffect(() => {
    if (!studioReady) return
    rememberStudio({ format: studioFormat, collage, carousel })
  }, [studioReady, studioFormat, collage, carousel, rememberStudio])

  useEffect(() => {
    if (!studioReady) return
    if (photoCount > 0) {
      sawPhotos.current = true
      return
    }
    if (!sawPhotos.current) return
    sawPhotos.current = false
    setCollage(null)
    setCarousel(null)
    setStudioFormat('collage')
  }, [studioReady, photoCount])

  const hasPhoto = (id: string | null) => id !== null && session.photos.some((p) => p.id === id)
  const studioHasPhotos =
    studioFormat === 'collage'
      ? Boolean(collage?.slides.some((s) => s.cells.some((c) => hasPhoto(c.photoId))))
      : Boolean(carousel?.frames.some((f) => hasPhoto(f.photoId)))

  const onHistogram = useCallback((bins: HistogramBins, clipping: ClippingStats) => {
    setHistogram({ bins, clipping })
  }, [])

  const begin = () => {
    setScrubbing(true)
    session.beginEdit()
  }
  const commit = () => {
    setScrubbing(false)
    session.commitEdit()
  }

  const histogramPanel = (
    <HistogramPanel
      bins={histogram?.bins ?? null}
      clipping={histogram?.clipping ?? null}
      showClipping={session.showClipping}
      onToggleClipping={() => session.setShowClipping(!session.showClipping)}
      onHide={phone ? () => changeHistogramHidden(true) : undefined}
    />
  )

  // Phones show it in the photos tray of the floating dock instead of a column.
  const filmstrip = (
    <Filmstrip
      photos={session.visiblePhotos}
      totalCount={session.photos.length}
      activeId={session.activeId}
      selectedIds={session.selectedIds}
      visible={phone || session.filmstripVisible}
      filter={session.filmstripFilter}
      onFilterChange={session.setFilmstripFilter}
      onSelect={session.selectPhoto}
      onOpen={session.handleOpen}
      alwaysShowAdd={phone}
      onClear={() => setClearOpen(true)}
      onRemove={requestRemove}
      onSelectAll={session.selectAll}
    />
  )

  return (
    <div className="app">
      <Toolbar
        mode={mode}
        onModeChange={changeMode}
        canExport={mode === 'collage' ? studioHasPhotos : mode === 'design' ? Boolean(design) : canEdit}
        canEdit={canEdit}
        canPaste={Boolean(session.pastePlan?.targets.length)}
        canUndo={session.canUndo}
        canRedo={session.canRedo}
        history={canEdit ? session.history : null}
        onJumpHistory={session.jumpToHistory}
        status={session.status}
        selectionCount={session.selectedIds.length}
        onOpen={session.handleOpen}
        onUndo={session.undo}
        onRedo={session.redo}
        onCopy={session.copyEdits}
        onPaste={session.openPaste}
        onExport={() => {
          if (mode === 'collage') studioApi.current?.exportSlides()
          else if (mode === 'design') designApi.current?.exportSlides()
          else if (mode === 'parallax') parallaxApi.current?.exportMp4()
          else session.setExportOpen(true)
        }}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onClearWorkspace={() => setClearOpen(true)}
      >
        <CreatorHint />
      </Toolbar>

      {mode === 'collage' && studioFormat === 'carousel' && carousel ? (
        <CarouselStudio
          photos={session.photos}
          doc={carousel}
          onChange={updateCarousel}
          onFormatChange={openStudio}
          onOpen={() => session.handleOpen()}
          onNotify={session.showToast}
          filter={session.filmstripFilter}
          onFilterChange={session.setFilmstripFilter}
          apiRef={studioApi}
        />
      ) : mode === 'design' && design ? (
        <Suspense fallback={<div className="workspace" role="region" aria-label={copy.design.region} />}>
          <DesignStudio
            photos={session.photos}
            doc={design}
            onChange={setDesign}
            onOpen={() => session.handleOpen()}
            onNotify={session.showToast}
            apiRef={designApi}
          />
        </Suspense>
      ) : mode === 'parallax' ? (
        <Suspense
          fallback={<div className="workspace" role="region" aria-label={copy.parallax.region} />}
        >
          <ParallaxStudio
            photo={session.activePhoto}
            photoCount={photoCount}
            phone={phone}
            filmstrip={filmstrip}
            onNotify={session.showToast}
            apiRef={parallaxApi}
          />
        </Suspense>
      ) : mode === 'collage' && collage ? (
        <CollageStudio
          photos={session.photos}
          doc={collage}
          onChange={updateCollage}
          onFormatChange={openStudio}
          onOpen={() => session.handleOpen()}
          onNotify={session.showToast}
          filter={session.filmstripFilter}
          onFilterChange={session.setFilmstripFilter}
          apiRef={studioApi}
        />
      ) : (
        <div
          className={
            session.filmstripVisible
              ? 'workspace'
              : 'workspace workspace--no-filmstrip'
          }
        >
          {!phone && filmstrip}

          <main className={session.sessionOffer ? 'stage stage--resume' : 'stage'}>
            <PreviewCanvas
              src={session.activePhoto?.objectUrl ?? null}
              rawFile={
                session.activePhoto && isRawFile(session.activePhoto.file)
                  ? session.activePhoto.file
                  : null
              }
              edits={edits}
              name={session.activePhoto?.name}
              compareMode={session.compareMode}
              split={session.splitMode}
              onToggleSplit={canEdit ? session.toggleSplit : undefined}
              showClipping={session.showClipping}
              scrubbing={scrubbing}
              onRotate={
                canEdit
                  ? (rotate) => {
                      // A quarter turn swaps the image's sides inside the straightened frame.
                      const turned = (rotate - edits.rotate) % 180 !== 0
                      const image = frameSize && (turned ? { w: frameSize.image.h, h: frameSize.image.w } : frameSize.image)
                      const crop = image ? fitCropInImage(edits.crop, image) : edits.crop
                      session.updateEdits({ rotate, crop }, { commit: true })
                    }
                  : undefined
              }
              onHistogram={onHistogram}
              onFrameSize={setFrameSize}
              onOpen={(opts) => session.handleOpen(opts)}
              rawIntent={session.openIntent === 'raw'}
              onOpenSamples={() => void session.openSamples({ retry: true })}
              onOpenSample={(name) => {
                if (isSamplePhoto(name)) void session.openSample(name)
              }}
              cropOverlay={
                canEdit && session.panelFocus === 'crop' && session.cropMode
                  ? {
                      crop: edits.crop,
                      aspect: aspectRatioFor(cropAspect.id, cropAspect.flipped, frameSize?.image ?? null),
                      image: frameSize?.image ?? null,
                      onChange: (crop) => session.updateEdits({ crop }),
                      onBegin: begin,
                      onCommit: commit,
                    }
                  : null
              }
              maskOverlay={
                canEdit && session.panelFocus === 'local'
                  ? {
                      items: edits.localAdjustments,
                      selectedId: selectedMaskId,
                      brush,
                      onSelect: setSelectedMaskId,
                      onChange: session.updateLocal,
                      onBegin: begin,
                      onCommit: commit,
                    }
                  : null
              }
              healOverlay={
                // The noise reduction preview sits in the same panel: while it is on the photo, it wins.
                canEdit && session.panelFocus === 'heal' && !denoisePreview && !denoisePending
                  ? {
                      spots: edits.heal,
                      selectedId: selectedSpot,
                      tool: healTool,
                      showOutlines: showSpots,
                      sizePreview,
                      onSelect: setSelectedSpotId,
                      onAdd: (spot) => {
                        setHeal([...edits.heal, spot], { commit: true })
                        setSelectedSpotId(spot.id)
                      },
                      onChange: updateSpot,
                      onBegin: begin,
                      onCommit: commit,
                    }
                  : null
              }
              liquifyOverlay={
                canEdit && session.panelFocus === 'liquify'
                  ? {
                      tool: liquifyTool,
                      sizePreview,
                      onBegin: () => {
                        liquifyBase.current = edits.liquify
                        begin()
                      },
                      onChange: (stroke) => session.updateEdits({ liquify: [...liquifyBase.current, stroke] }),
                      onCommit: commit,
                    }
                  : null
              }
              refineOverlay={
                refining
                  ? {
                      tool: refining,
                      onStroke: (stroke) =>
                        session.updateEdits(
                          { background: { ...edits.background, refine: [...edits.background.refine, stroke] } },
                          { commit: true },
                        ),
                    }
                  : null
              }
              focusOverlay={
                pickingFocus && edits.lensBlur
                  ? {
                      focus: edits.lensBlur.focus,
                      label: t('Tap the photo where it should be sharp.'),
                      onPick: (focus) =>
                        session.updateEdits(
                          { lensBlur: { ...edits.lensBlur!, focus } },
                          { commit: true },
                        ),
                    }
                  : null
              }
              denoiseOverlay={
                denoisePreview || denoisePending
                  ? {
                      preview: denoisePreview,
                      pending: denoisePending,
                      strength: denoiseState.strength,
                    }
                  : null
              }
              maskTint={canEdit && session.panelFocus === 'local' && showMaskTint ? selectedMask : null}
              showGrid={canEdit && session.panelFocus === 'geometry'}
              onPickWhiteBalance={
                canEdit && pickingWhiteBalance
                  ? (wb) => {
                      session.updateEdits(wb, { commit: true })
                      setPickingWhiteBalance(false)
                    }
                  : null
              }
              apiRef={previewApi}
            />
            {session.exportHandoff && (
              <ExportHandoffBar
                count={session.exportHandoff.files.length}
                onShare={() => void session.shareExportHandoff()}
                onSave={() => void session.saveExportHandoff()}
                onDismiss={session.dismissExportHandoff}
              />
            )}
            {showGuided && session.activePhoto && (
              <GuidedFirstStep
                photoId={session.activePhoto.id}
                src={session.activePhoto.objectUrl}
                geometry={{ rotate: edits.rotate, crop: edits.crop }}
                selectedPresetId={session.selectedPresetId}
                concealed={guidedConcealed}
                onApply={session.applyPreset}
                onExport={() => session.setExportOpen(true)}
                onDismiss={() => {
                  dismissGuidedStep()
                  setGuidedSkipped(true)
                }}
              />
            )}
            {session.sessionOffer && (
              <ContinueCard
                offer={session.sessionOffer}
                onContinue={() => void session.continueSavedSession()}
                onFresh={() => void session.startFreshSession()}
              />
            )}
            <PostExportInstall />
            <CoffeeTip />
            <WelcomeCapture />
            {/* Phones: the one-time saved line waits until the guided strip is done, so the photo is not buried. */}
            <SavedNotice hold={session.toast != null || (phone && showGuided)} />
          </main>

          {phone && (
            <PhoneDock
              photoCount={session.photos.length}
              onAddPhotos={session.handleOpen}
              onPhotosTray={setPhotosTrayOpen}
              filmstrip={filmstrip}
              overlay={
                <>
                  {canEdit && !histogramHidden && histogramPanel}
                  <CreatorFab />
                </>
              }
              exit={
                canEdit && photoTool
                  ? {
                      label: copy.panels.closeTool(
                        copy.panels[session.panelFocus] ?? 'tool',
                      ),
                      onExit: exitTool,
                    }
                  : null
              }
              action={canEdit ? {
                kind: 'menu',
                items: [
                  ...PANELS.filter((panel) => panel.id !== 'crop').map(({ id }) => ({
                    id,
                    label: copy.panels[id],
                    creator: id === 'heal',
                    icon: <PanelIcon id={id} size={18} />,
                    active: sheetOpen && id === session.panelFocus,
                    onSelect: () => selectPanel(id),
                  })),
                  // A hidden histogram comes back from the tools menu.
                  ...(histogramHidden
                    ? [
                        {
                          id: 'histogram',
                          label: copy.panels.histogram,
                          icon: <HistogramIcon />,
                          extra: true,
                          onSelect: () => changeHistogramHidden(false),
                        },
                      ]
                    : []),
                  // Crop is last so it sits next to the tools button. Desktop tabs keep their order.
                  ...PANELS.filter((panel) => panel.id === 'crop').map(({ id }) => ({
                    id,
                    label: copy.panels[id],
                    icon: <PanelIcon id={id} size={18} />,
                    active: sheetOpen && id === session.panelFocus,
                    onSelect: () => selectPanel(id),
                  })),
                ],
              } : undefined}
            />
          )}

          {/* Phones show the tool sheet only once a tool is picked: until then the photo gets the whole screen. */}
          {(!phone || (canEdit && sheetOpen)) && (
          <aside
            className={['sidebar', !canEdit && 'sidebar--idle', sheetSwipe.offset !== 0 && 'sidebar--dragging']
              .filter(Boolean)
              .join(' ')}
            style={sheetSwipe.offset ? { transform: `translateY(${sheetSwipe.offset}px)` } : undefined}
            aria-label={copy.panels.editorPanels}
          >
            {phone && (
              <PhoneSheetHead
                icon={<PanelIcon id={session.panelFocus} />}
                title={copy.panels[session.panelFocus]}
                onClose={() => setSheetCollapsed(true)}
                tabsRef={setSheetTabSlot}
                reset={toolReset}
                {...swipe}
              />
            )}
            {!phone && (
            <div className="panel-tabs" role="tablist" aria-label={copy.panels.tablist} ref={tabsRef}>
              {PANELS.map(({ id }, index) => {
                const label = copy.panels[id]
                return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={session.panelFocus === id}
                  className={
                    session.panelFocus === id ? 'panel-tab panel-tab--active' : 'panel-tab'
                  }
                  title={`${label} (⇧${index + 1})`}
                  onClick={() => selectPanel(id)}
                >
                  <PanelIcon id={id} />
                  <span className={id === 'heal' ? 'panel-tab__label creator-text' : 'panel-tab__label'}>{label}</span>
                </button>
              )})}
            </div>
            )}

            <SheetTabsContext.Provider value={sheetTabs}>
            <div className="sidebar__scroll">
              {!phone && histogramPanel}
              {!phone && (
                <div className="panel-reset">
                  <button
                    type="button"
                    className="link-btn panel-reset__btn"
                    disabled={toolReset.disabled}
                    onClick={toolReset.onReset}
                  >
                    {RESET_ICON}
                    {toolReset.label}
                  </button>
                </div>
              )}

              {session.panelFocus === 'adjust' && (
                <AdjustmentsPanel
                  edits={edits}
                  disabled={!canEdit}
                  pickingWhiteBalance={pickingWhiteBalance}
                  onChange={session.updateEdits}
                  onReset={session.resetEdits}
                  onAutoTone={autoTone}
                  onAutoWhiteBalance={autoWhiteBalance}
                  onTogglePicker={() => setPickingWhiteBalance((v) => !v)}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'color' && (
                <ColorPanel
                  edits={edits}
                  disabled={!canEdit}
                  onChange={session.updateEdits}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'effects' && (
                <EffectsPanel
                  edits={edits}
                  disabled={!canEdit}
                  onChange={session.updateEdits}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'curve' && (
                <ToneCurvePanel
                  edits={edits}
                  disabled={!canEdit}
                  histogram={histogram?.bins ?? null}
                  onChange={session.updateEdits}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'crop' && (
                <CropPanel
                  edits={edits}
                  disabled={!canEdit}
                  cropMode={session.cropMode}
                  onToggleCropMode={() => session.setCropMode(!session.cropMode)}
                  aspectId={cropAspect.id}
                  aspectFlipped={cropAspect.flipped}
                  onAspectChange={(id, flipped) => setCropAspect({ id, flipped })}
                  frameSize={frameSize}
                  onChange={session.updateEdits}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'geometry' && (
                <GeometryPanel
                  edits={edits}
                  disabled={!canEdit}
                  uprightBusy={uprightBusy}
                  caBusy={caBusy}
                  onChange={session.updateEdits}
                  onUpright={applyUpright}
                  onAutoChromaticAberration={autoChromaticAberration}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'heal' && (
                <Sections name="heal" label={copy.panels.sections.tablist}>
                <Section
                  id="background"
                  label={copy.panels.sections.background}
                  dot={edits.background.mode !== 'original'}
                >
                <BackgroundPanel
                  background={edits.background}
                  disabled={!canEdit}
                  onChange={(background, opts) => session.updateEdits({ background }, opts)}
                  onBegin={begin}
                  onCommit={commit}
                  refine={refining}
                  onRefineChange={setRefineTool}
                />
                </Section>
                <Section id="focus" label={copy.panels.sections.focus} dot={Boolean(edits.lensBlur && edits.lensBlur.amount > 0)}>
                <LensBlurPanel
                  blur={edits.lensBlur}
                  disabled={!canEdit}
                  onChange={(lensBlur, opts) => session.updateEdits({ lensBlur }, opts)}
                  onBegin={begin}
                  onCommit={commit}
                  picking={pickingFocus}
                  onPickingChange={setPickingFocus}
                />
                </Section>
                <Section id="spots" label={copy.panels.sections.spots} dot={edits.heal.length > 0}>
                <HealPanel
                  spots={edits.heal}
                  disabled={!canEdit}
                  selectedId={selectedSpot}
                  tool={healTool}
                  showOutlines={showSpots}
                  onToggleOutlines={toggleSpots}
                  onToolChange={setHealTool}
                  onSelect={setSelectedSpotId}
                  onUpdate={updateSpot}
                  onRemove={removeSpot}
                  onClear={() => setHeal([], { commit: true })}
                  onNewSource={newSpotSource}
                  onSizePreview={previewBrushSize}
                  onBegin={begin}
                  onCommit={commit}
                />
                </Section>
                {/* Both Creator tools in one block, with one Creator mark for the pair. */}
                <Section id="creator" label={copy.panels.sections.creator} creator>
                  <div className="panel creator-zone">
                  <div className="creator-zone__head">
                    {creator ? (
                      <span className="pro-badge pro-badge--static">
                        <span aria-hidden="true">✦</span>
                        {copy.pro.badge}
                      </span>
                    ) : (
                      <ProBadge source="panel" />
                    )}
                  </div>
                  <section className="adjust-group upscale-card" aria-label={copy.panels.upscaleTitle}>
                    <div className="adjust-group__header">
                      <div className="heading-tip">
                        <h3 className="adjust-group__title creator-text">{copy.panels.upscaleTitle}</h3>
                        <InfoTip label={copy.panels.upscaleAbout}>{copy.panels.upscaleText}</InfoTip>
                      </div>
                    </div>
                    <div className="upscale-card__actions">
                      {([2, 4] as const).map((factor) => (
                        <button
                          key={factor}
                          type="button"
                          className={!creator && factor > FREE_UPSCALE ? 'btn btn--sm btn--creator' : 'btn btn--sm'}
                          disabled={!canEdit}
                          onClick={() => {
                            // 4× without a key: say what Creator is instead of opening the export.
                            if (!creator && factor > FREE_UPSCALE) return openProDialog('upscale4')
                            preloadModel('upscale')
                            session.setExportOptions((prev) => ({ ...prev, upscale: factor }))
                            setExportDialogKey((key) => key + 1)
                            session.setExportOpen(true)
                          }}
                        >
                          {copy.panels.upscaleButton(factor)}
                          {!creator && factor > FREE_UPSCALE && (
                            <span className="creator-mark" aria-hidden="true">
                              ✦
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                  <DenoisePanel
                    photo={session.activePhoto ?? null}
                    disabled={!canEdit}
                    onExport={(denoise) => {
                      preloadDenoiser()
                      session.setExportOptions((prev) => ({ ...prev, denoise }))
                      setExportDialogKey((key) => key + 1)
                      session.setExportOpen(true)
                    }}
                  />
                  </div>
                </Section>
                </Sections>
              )}

              {session.panelFocus === 'liquify' && (
                <LiquifyPanel
                  strokeCount={edits.liquify.length}
                  disabled={!canEdit}
                  tool={liquifyTool}
                  onToolChange={setLiquifyTool}
                  onClear={() => session.updateEdits({ liquify: [] }, { commit: true })}
                  onSizePreview={previewBrushSize}
                />
              )}

              {session.panelFocus === 'local' && (
                <LocalAdjustPanel
                  edits={edits}
                  disabled={!canEdit}
                  selectedId={selectedMaskId}
                  brush={brush}
                  showOverlay={showMaskTint}
                  onSelect={setSelectedMaskId}
                  onAdd={session.addLocal}
                  onAddTeeth={() => {
                    session.addLocal('brush', { name: 'Teeth', whiten: 60 })
                    // Teeth are small: start with a small, soft brush.
                    setBrush({ size: 0.012, feather: 0.5, flow: 1, erase: false })
                  }}
                  onAddBackground={() => session.addLocal('subject', { name: 'Background', invert: true })}
                  onUpdate={session.updateLocal}
                  onRemove={session.removeLocal}
                  onBrushChange={setBrush}
                  onToggleOverlay={() => setShowMaskTint((v) => !v)}
                  onBegin={begin}
                  onCommit={commit}
                />
              )}

              {session.panelFocus === 'presets' && (
                <PresetsPanel
                  presets={session.presets}
                  previewSrc={session.activePhoto?.objectUrl ?? null}
                  previewGeometry={
                    session.activePhoto
                      ? { rotate: session.activePhoto.edits.rotate, crop: session.activePhoto.edits.crop }
                      : null
                  }
                  selectedPresetId={session.selectedPresetId}
                  intensity={session.presetIntensity}
                  disabled={!canEdit}
                  onSave={session.savePreset}
                  onUpdateSelected={session.updateSelectedPreset}
                  onApply={session.applyPreset}
                  onPreviewLocked={(preset) => {
                    session.applyPreset(preset)
                    openFilmPackDialog('film_pack')
                  }}
                  onRemove={session.removePreset}
                  onIntensityChange={session.setPresetIntensity}
                  onDelete={session.deletePreset}
                  onExport={session.exportPreset}
                  onExportAll={session.exportAllPresets}
                  onImport={session.importPreset}
                  currentEdits={session.activePhoto?.edits ?? null}
                  currentName={session.activePhoto?.name ?? 'look'}
                />
              )}

              {/* Phones hide the sidebar footer, so the support links close each panel instead. Creator floats on the photo. */}
              {phone && (
                <div className="sheet-extras">
                  <div className="sheet-extras__links">
                    <GithubStar />
                    <DonateButton />
                    <FeedbackLink />
                  </div>
                </div>
              )}
            </div>
            </SheetTabsContext.Provider>

            {session.panelFocus !== 'presets' && <CreatorPromo source="sidebar" height={250} />}
            <div className="sidebar__github">
              <GithubStar compact />
              <DonateButton compact />
              <FeedbackLink compact />
            </div>
            {/* Phones show it in the toolbar's More menu instead. */}
            <p className="sidebar__version">{copy.update.current(APP_VERSION)}</p>
          </aside>
          )}
        </div>
      )}

      <ExportDialog
        key={exportDialogKey}
        open={session.exportOpen}
        initial={session.exportOptions}
        previewSrc={session.activePhoto?.objectUrl ?? null}
        selectionCount={Math.max(1, session.selectedIds.length)}
        onClose={() => session.setExportOpen(false)}
        onExport={session.runExport}
      />

      <PasteDialog
        open={session.pasteOpen}
        sourceName={session.pastePlan?.source.name ?? ''}
        targetCount={session.pastePlan?.targets.length ?? 0}
        initial={session.pasteGroupIds}
        onPaste={session.pasteEdits}
        onCancel={session.closePaste}
      />

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ConfirmDialog
        open={clearOpen}
        title={copy.confirm.clearTitle}
        confirmLabel={copy.confirm.remove(session.photos.length)}
        onCancel={closeClear}
        onConfirm={() => {
          session.clearWorkspace()
          setCollage(null)
          setCarousel(null)
          setDesign(null)
          closeClear()
        }}
      >
        <p>
          {copy.confirm.body(session.photos.length)}
        </p>
        <p className="confirm__note">{copy.confirm.note}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={removeIds !== null}
        title={copy.confirm.removeTitle(removeIds?.length ?? 1)}
        confirmLabel={copy.confirm.remove(removeIds?.length ?? 1)}
        dontAskLabel={copy.confirm.dontAskAgain}
        onCancel={closeRemove}
        onConfirm={(dontAskAgain) => {
          if (dontAskAgain) skipRemoveConfirm()
          if (removeIds) removeNow(removeIds)
          closeRemove()
        }}
      >
        <p>
          {copy.confirm.removeBody(
            removeIds?.length ?? 1,
            session.photos.find((p) => p.id === removeIds?.[0])?.name ?? '',
          )}
        </p>
        <p className="confirm__note">{copy.confirm.note}</p>
      </ConfirmDialog>

      {draggingFiles && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay__card">
            <p className="drop-overlay__title">{copy.drop.title}</p>
            <p className="drop-overlay__detail">{copy.drop.detail}</p>
          </div>
        </div>
      )}

      <Toast toast={session.toast} onDismiss={session.dismissToast} />
      <UpdateBanner onBeforeReload={session.flushSession} />
      <StarNudge />
      <SurveyDialog />
      <FeedbackDialog />
      <ProDialog photo={session.activePhoto ?? null} />
      <FilmPackDialog
        onDismissLocked={() => {
          if (session.selectedPresetId && isFilmPackPreset(session.selectedPresetId)) session.removePreset()
        }}
      />
    </div>
  )
}
