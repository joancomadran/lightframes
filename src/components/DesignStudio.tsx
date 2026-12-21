import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { COARSE_QUERY, PHONE_QUERY, useMediaQuery } from '../hooks/useMediaQuery'
import {
  createExportLoader,
  useDevelopedPreviews,
  useSlideExport,
  type Notify,
  type StudioApi,
} from '../hooks/useStudio'
import { trackToolUsed } from '../lib/analytics'
import { clampCanvasSize } from '../lib/canvasLimits.js'
import { canvasToBlob, developForBox } from '../lib/collage'
import {
  DEFAULT_SHADOW,
  DESIGN_ASPECT_IDS,
  GRADIENT_PRESETS,
  SHAPE_KINDS,
  alignOnPage,
  arrangeLayer,
  aspectSize,
  designPhotoIds,
  displayText,
  duplicateLayer,
  fillSwatch,
  gradientFill,
  hitTest,
  imageLayer,
  layerBox,
  measureTextLayout,
  paintDesign,
  removeLayer,
  resetTextLayoutCache,
  resizeDoc,
  rotatePoint,
  shapeLayer,
  snapMove,
  textLayer,
  updateLayer,
  type AlignOnPage,
  type Arrange,
  type DesignAspectId,
  type DesignDoc,
  type DesignFill,
  type DesignImage,
  type DesignLayer,
  type ShapeKind,
  type ShapeLayer,
  type SnapGuide,
  type TextLayer,
} from '../lib/design'
import { ensureFont, fontByFamily, nearestWeight, registerFont } from '../lib/designFonts'
import type { PhotoSession } from '../types/edits'
import { ColorRow, FillEditor, FontPicker, Segmented } from './DesignControls'
import { Slider } from './Slider'
import { ExportStatus } from './StudioShared'

type DesignStudioProps = {
  photos: PhotoSession[]
  doc: DesignDoc
  onChange: (doc: DesignDoc) => void
  onOpen: () => Promise<PhotoSession[]>
  onNotify: Notify
  apiRef?: { current: StudioApi | null }
}

type Tab = 'text' | 'elements' | 'background' | 'layers'

type Handle = 'nw' | 'ne' | 'se' | 'sw' | 'n' | 'e' | 's' | 'w' | 'rotate'

type Drag = {
  kind: 'move' | Handle
  start: { x: number; y: number }
  layer: DesignLayer
  box: { x: number; y: number; w: number; h: number }
  moved: boolean
}

type ExportSettings = { format: 'jpeg' | 'png'; scale: 1 | 2 | 3; quality: number }

const EXPORT_KEY = 'lightframes:design-export'

function loadExportSettings(): ExportSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(EXPORT_KEY) ?? 'null') as Partial<ExportSettings> | null
    return {
      format: raw?.format === 'png' ? 'png' : 'jpeg',
      scale: raw?.scale === 1 || raw?.scale === 3 ? raw.scale : 2,
      quality: typeof raw?.quality === 'number' && raw.quality >= 0.5 && raw.quality <= 1 ? raw.quality : 0.92,
    }
  } catch {
    return { format: 'jpeg', scale: 2, quality: 0.92 }
  }
}

const SIGNS: Record<Exclude<Handle, 'rotate'>, [number, number]> = {
  nw: [-1, -1],
  ne: [1, -1],
  se: [1, 1],
  sw: [-1, 1],
  n: [0, -1],
  e: [1, 0],
  s: [0, 1],
  w: [-1, 0],
}

const HISTORY_LIMIT = 100
/** Changes to one control closer together than this are one undo step. */
const MERGE_MS = 900

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

const ShapeIcon = ({ shape }: { shape: ShapeKind }) => {
  const common = { fill: 'currentColor' }
  return (
    <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
      {shape === 'rect' && <rect x="5" y="5" width="30" height="30" {...common} />}
      {shape === 'rounded' && <rect x="5" y="5" width="30" height="30" rx="7" {...common} />}
      {shape === 'ellipse' && <circle cx="20" cy="20" r="15" {...common} />}
      {shape === 'triangle' && <path d="M20 5 35 35H5Z" {...common} />}
      {shape === 'star' && (
        <path d="m20 4 4.7 10.3 11.3 1.2-8.5 7.6 2.4 11.1L20 28.5l-9.9 5.7 2.4-11.1L4 15.5l11.3-1.2Z" {...common} />
      )}
      {shape === 'heart' && (
        <path d="M20 35S5 26 5 15.5A8 8 0 0 1 20 11a8 8 0 0 1 15 4.5C35 26 20 35 20 35Z" {...common} />
      )}
      {shape === 'line' && <rect x="4" y="18" width="32" height="4" rx="2" {...common} />}
    </svg>
  )
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export function DesignStudio({ photos, doc, onChange, onOpen, onNotify, apiRef }: DesignStudioProps) {
  const { copy, strings } = useEditorLang()
  const tx = copy.design
  const coarse = useMediaQuery(COARSE_QUERY)
  const phone = useMediaQuery(PHONE_QUERY)
  const propsRef = useRef<HTMLElement>(null)
  const [tab, setTab] = useState<Tab>('text')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [guides, setGuides] = useState<SnapGuide[]>([])
  const [fontTick, setFontTick] = useState(0)
  const [imgTick, setImgTick] = useState(0)
  const [exportSettings, setExportSettings] = useState(loadExportSettings)
  const [view, setView] = useState({ w: 0, h: 0 })

  const docRef = useRef(doc)
  docRef.current = doc
  const pastRef = useRef<DesignDoc[]>([])
  const futureRef = useRef<DesignDoc[]>([])
  const lastKeyRef = useRef<{ key: string; at: number } | null>(null)
  const gestureRef = useRef<DesignDoc | null>(null)
  const [, setHistoryTick] = useState(0)
  const dragRef = useRef<Drag | null>(null)
  const lastTapRef = useRef<{ id: string; at: number } | null>(null)
  const clipboardRef = useRef<DesignLayer | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    trackToolUsed('design')
  }, [])

  // Phones: the page stays on top, so a new selection brings its settings up just under it.
  useEffect(() => {
    if (phone && selectedId) propsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [phone, selectedId])

  // ——— History ———

  const set = useCallback(
    (next: DesignDoc) => {
      docRef.current = next
      onChange(next)
    },
    [onChange],
  )

  /** A change with an undo step; changes with the same key in quick succession share one. */
  const commit = useCallback(
    (update: (d: DesignDoc) => DesignDoc, key?: string) => {
      const current = docRef.current
      const next = update(current)
      if (next === current) return
      const now = performance.now()
      const last = lastKeyRef.current
      const merge = key && last && last.key === key && now - last.at < MERGE_MS
      if (!merge) {
        pastRef.current = [...pastRef.current.slice(-HISTORY_LIMIT + 1), current]
        futureRef.current = []
        setHistoryTick((t) => t + 1)
      }
      lastKeyRef.current = key ? { key, at: now } : null
      set(next)
    },
    [set],
  )

  const beginGesture = () => {
    gestureRef.current = docRef.current
    lastKeyRef.current = null
  }

  const endGesture = () => {
    const before = gestureRef.current
    gestureRef.current = null
    if (before && before !== docRef.current) {
      pastRef.current = [...pastRef.current.slice(-HISTORY_LIMIT + 1), before]
      futureRef.current = []
      setHistoryTick((t) => t + 1)
    }
  }

  const undo = useCallback(() => {
    const prev = pastRef.current.at(-1)
    if (!prev) return
    pastRef.current = pastRef.current.slice(0, -1)
    futureRef.current = [docRef.current, ...futureRef.current]
    lastKeyRef.current = null
    setHistoryTick((t) => t + 1)
    set(prev)
  }, [set])

  const redo = useCallback(() => {
    const next = futureRef.current[0]
    if (!next) return
    futureRef.current = futureRef.current.slice(1)
    pastRef.current = [...pastRef.current, docRef.current]
    lastKeyRef.current = null
    setHistoryTick((t) => t + 1)
    set(next)
  }, [set])

  const selected = doc.layers.find((l) => l.id === selectedId) ?? null
  const editing = doc.layers.find((l): l is TextLayer => l.id === editingId && l.type === 'text') ?? null

  useEffect(() => {
    if (selectedId && !doc.layers.some((l) => l.id === selectedId)) setSelectedId(null)
    if (editingId && !doc.layers.some((l) => l.id === editingId)) setEditingId(null)
  }, [doc.layers, selectedId, editingId])

  const patchLayer = useCallback(
    (id: string, patch: Partial<DesignLayer>, key?: string) => commit((d) => updateLayer(d, id, patch), key && `${key}:${id}`),
    [commit],
  )

  // ——— Photos ———

  const photoById = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos])
  const photoIds = designPhotoIds(doc)
  const previews = useDevelopedPreviews(photos, photoIds)
  const imageCache = useRef(new Map<string, HTMLImageElement>())

  useEffect(() => {
    const wanted = new Set<string>()
    for (const id of photoIds) {
      const preview = previews.get(id)?.url
      const thumb = photoById.get(id)?.thumbnailUrl
      for (const url of [preview, thumb]) {
        if (!url) continue
        wanted.add(url)
        if (imageCache.current.has(url)) continue
        const img = new Image()
        img.src = url
        img
          .decode()
          .then(() => {
            imageCache.current.set(url, img)
            setImgTick((t) => t + 1)
          })
          .catch(() => {})
      }
    }
    for (const url of imageCache.current.keys()) if (!wanted.has(url)) imageCache.current.delete(url)
    // photoIds is derived from doc; its string form is the dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previews, photoById, photoIds.join('|')])

  const images = useCallback(
    (id: string): DesignImage | null => {
      const preview = previews.get(id)?.url
      const thumb = photoById.get(id)?.thumbnailUrl
      const img = (preview && imageCache.current.get(preview)) || (thumb && imageCache.current.get(thumb)) || null
      return img ? { image: img, width: img.naturalWidth, height: img.naturalHeight } : null
    },
    // imgTick: the cache is a ref; the tick says it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [previews, photoById, imgTick],
  )

  // "Photo" format follows the developed background photo's proportions.
  const bgPreview = doc.background.photoId ? previews.get(doc.background.photoId) : undefined
  useEffect(() => {
    if (doc.aspect !== 'photo' || !bgPreview) return
    const size = aspectSize('photo', bgPreview.w / bgPreview.h)
    if (Math.abs(size.width - doc.width) > 1 || Math.abs(size.height - doc.height) > 1) {
      set(resizeDoc(doc, size.width, size.height))
    }
  }, [doc, bgPreview, set])

  // ——— Fonts ———

  const fontsKey = doc.layers
    .filter((l): l is TextLayer => l.type === 'text')
    .map((l) => `${l.font}|${l.weight}|${l.italic}`)
    .join(';')

  useEffect(() => {
    let cancelled = false
    const layers = docRef.current.layers.filter((l): l is TextLayer => l.type === 'text')
    for (const l of layers) registerFont(l.font)
    void Promise.all(layers.map((l) => ensureFont(l.font, l.weight, l.italic, displayText(l)))).then(() => {
      if (cancelled) return
      resetTextLayoutCache()
      setFontTick((t) => t + 1)
    })
    return () => {
      cancelled = true
    }
  }, [fontsKey])

  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return
    const onDone = () => {
      resetTextLayoutCache()
      setFontTick((t) => t + 1)
    }
    document.fonts.addEventListener('loadingdone', onDone)
    return () => document.fonts.removeEventListener('loadingdone', onDone)
  }, [])

  // ——— Stage size and painting ———

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const measure = () => setView({ w: host.clientWidth, h: host.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    return () => ro.disconnect()
  }, [])

  const pad = 24
  const viewScale =
    view.w > 0 && view.h > 0 ? Math.max(0.05, Math.min((view.w - pad * 2) / doc.width, (view.h - pad * 2) / doc.height)) : 0
  const frameW = Math.round(doc.width * viewScale)
  const frameH = Math.round(doc.height * viewScale)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || frameW < 2 || frameH < 2) return
    const frame = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const pw = Math.round(frameW * dpr)
      const ph = Math.round(frameH * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, pw, ph)
      paintDesign(ctx, doc, { scale: pw / doc.width, images, skipLayerId: editingId })
    })
    return () => cancelAnimationFrame(frame)
  }, [doc, frameW, frameH, images, editingId, fontTick])

  // ——— Adding things ———

  const add = useCallback(
    (added: DesignLayer) => {
      const d = docRef.current
      // A new element steps down from one already sitting in the same spot, so they don't stack invisibly.
      let layer = added
      const centre = (l: DesignLayer) => {
        const b = layerBox(l)
        return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
      }
      const fullPage = layer.w >= d.width - 1 && layer.type === 'shape'
      for (let step = 0; step < 8 && !fullPage; step++) {
        const c = centre(layer)
        if (!d.layers.some((l) => Math.hypot(centre(l).x - c.x, centre(l).y - c.y) < d.width * 0.02)) break
        layer = { ...layer, y: layer.y + d.height * 0.07 } as DesignLayer
      }
      commit((doc) => ({ ...doc, layers: [...doc.layers, layer] }))
      setSelectedId(layer.id)
      setEditingId(null)
    },
    [commit],
  )

  const unit = doc.width / 1080

  /** Text that hugs its words, centred on the page, in a font that has loaded first. */
  const addText = async (patch: Partial<TextLayer>) => {
    const font = patch.font ?? 'Inter'
    const weight = patch.weight ?? 400
    const text = patch.text ?? ''
    await ensureFont(font, weight, patch.italic ?? false, patch.uppercase ? text.toLocaleUpperCase() : text)
    resetTextLayoutCache()
    const d = docRef.current
    const probe = textLayer(d, { ...patch, w: d.width * 4 })
    const natural = Math.max(...measureTextLayout(probe, document.createElement('canvas').getContext('2d')).lines.map((l) => l.width))
    const w = Math.min(d.width * 0.9, Math.ceil(natural + probe.size * 0.25))
    const layer = textLayer(d, { ...patch, w })
    add(layer)
  }

  const textPresets: { id: string; label: string; style: CSSProperties; patch: Partial<TextLayer> }[] = [
    {
      id: 'bold',
      label: tx.styleTexts.bold,
      style: { fontFamily: '"Anton"', fontSize: 22, textTransform: 'uppercase' },
      patch: {
        text: tx.styleTexts.bold,
        font: 'Anton',
        size: 150 * unit,
        lineHeight: 1,
        uppercase: true,
        shadow: { color: '#000000', alpha: 0.35, blur: 30, x: 0, y: 10 },
      },
    },
    {
      id: 'elegant',
      label: tx.styleTexts.elegant,
      style: { fontFamily: '"Playfair Display"', fontStyle: 'italic', fontSize: 22 },
      patch: { text: tx.styleTexts.elegant, font: 'Playfair Display', italic: true, weight: 500, size: 110 * unit },
    },
    {
      id: 'script',
      label: tx.styleTexts.script,
      style: { fontFamily: '"Pacifico"', fontSize: 16 },
      patch: { text: tx.styleTexts.script, font: 'Pacifico', size: 96 * unit, lineHeight: 1.3 },
    },
    {
      id: 'hand',
      label: tx.styleTexts.hand,
      style: { fontFamily: '"Caveat"', fontSize: 22, fontWeight: 600 },
      patch: { text: tx.styleTexts.hand, font: 'Caveat', weight: 600, size: 90 * unit },
    },
    {
      id: 'neon',
      label: tx.styleTexts.neon,
      style: { fontFamily: '"Montserrat"', fontWeight: 800, fontSize: 18, color: '#ffd6ec', textShadow: '0 0 8px #ff2d95' },
      patch: {
        text: tx.styleTexts.neon,
        font: 'Montserrat',
        weight: 800,
        size: 120 * unit,
        letterSpacing: 0.05,
        fill: { kind: 'solid', color: '#ffd6ec' },
        shadow: { color: '#ff2d95', alpha: 1, blur: 28, x: 0, y: 0 },
      },
    },
    {
      id: 'outline',
      label: tx.styleTexts.outline,
      style: { fontFamily: '"Bebas Neue"', fontSize: 26, letterSpacing: '0.04em', color: 'transparent', WebkitTextStroke: '1px #ffffff' },
      patch: {
        text: tx.styleTexts.outline,
        font: 'Bebas Neue',
        size: 170 * unit,
        lineHeight: 1,
        letterSpacing: 0.04,
        fill: null,
        stroke: { color: '#ffffff', width: 3 * unit },
      },
    },
    {
      id: 'label',
      label: tx.styleTexts.label,
      style: {
        fontFamily: '"Inter"',
        fontWeight: 700,
        fontSize: 12,
        letterSpacing: '0.2em',
        background: '#c8f560',
        color: '#141a12',
        padding: '0.2em 0.6em',
        borderRadius: 999,
      },
      patch: {
        text: tx.styleTexts.label,
        font: 'Inter',
        weight: 700,
        size: 30 * unit,
        uppercase: true,
        letterSpacing: 0.2,
        fill: { kind: 'solid', color: '#141a12' },
        highlight: { color: '#c8f560', alpha: 1, padding: 0.6, radius: 0.6 },
      },
    },
    {
      id: 'gradient',
      label: tx.styleTexts.gradient,
      style: {
        fontFamily: '"Poppins"',
        fontWeight: 800,
        fontSize: 20,
        background: 'linear-gradient(90deg, #f7971e, #ff4d94)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
      },
      patch: {
        text: tx.styleTexts.gradient,
        font: 'Poppins',
        weight: 800,
        size: 130 * unit,
        fill: gradientFill(['#f7971e', '#ff4d94'], 'linear', 90),
      },
    },
    {
      id: 'quote',
      label: tx.styleTexts.quote,
      style: { fontFamily: '"Lora"', fontStyle: 'italic', fontSize: 14 },
      patch: { text: tx.styleTexts.quote, font: 'Lora', italic: true, size: 56 * unit, lineHeight: 1.35 },
    },
  ]

  useEffect(() => {
    // Draw the style buttons in their own fonts.
    for (const font of ['Anton', 'Playfair Display', 'Pacifico', 'Caveat', 'Montserrat', 'Bebas Neue', 'Inter', 'Poppins', 'Lora']) {
      registerFont(font)
    }
  }, [])

  const addShape = (shape: ShapeKind, patch: Partial<ShapeLayer> = {}) => add(shapeLayer(docRef.current, shape, patch))

  const addOverlay = (kind: 'fadeBottom' | 'fadeTop' | 'vignette' | 'darken') => {
    const d = docRef.current
    const black = (alpha: number) => ({ color: '#000000', alpha })
    if (kind === 'fadeBottom') {
      const h = d.height * 0.6
      return addShape('rect', { x: 0, y: d.height - h, w: d.width, h, fill: { kind: 'linear', angle: 180, stops: [black(0), black(0.75)] } })
    }
    if (kind === 'fadeTop') {
      const h = d.height * 0.5
      return addShape('rect', { x: 0, y: 0, w: d.width, h, fill: { kind: 'linear', angle: 0, stops: [black(0), black(0.7)] } })
    }
    if (kind === 'vignette') {
      return addShape('rect', { x: 0, y: 0, w: d.width, h: d.height, fill: { kind: 'radial', stops: [black(0), black(0.65)] } })
    }
    return addShape('rect', { x: 0, y: 0, w: d.width, h: d.height, opacity: 0.35, fill: { kind: 'solid', color: '#000000' } })
  }

  const photoRatio = async (photo: PhotoSession): Promise<number> => {
    const preview = previews.get(photo.id)
    if (preview) return preview.w / preview.h
    const img = new Image()
    img.src = photo.thumbnailUrl
    try {
      await img.decode()
      return img.naturalWidth / Math.max(1, img.naturalHeight)
    } catch {
      return 1
    }
  }

  const addPhoto = async (photo: PhotoSession) => add(imageLayer(docRef.current, photo.id, await photoRatio(photo)))

  const setBackgroundPhoto = (photoId: string | null) =>
    commit((d) => ({ ...d, background: { ...d.background, photoId } }))

  const setAspect = (aspect: DesignAspectId) =>
    commit((d) => {
      const ratio = d.background.photoId ? previews.get(d.background.photoId) : undefined
      const size = aspectSize(aspect, ratio ? ratio.w / ratio.h : d.width / d.height)
      return resizeDoc(d, size.width, size.height, aspect)
    })

  // ——— Layer actions ———

  const duplicate = useCallback(() => {
    const layer = docRef.current.layers.find((l) => l.id === selectedId)
    if (!layer) return
    const copyLayer = duplicateLayer(layer, 24 * (docRef.current.width / 1080))
    commit((d) => {
      const index = d.layers.findIndex((l) => l.id === layer.id)
      const layers = [...d.layers]
      layers.splice(index + 1, 0, copyLayer)
      return { ...d, layers }
    })
    setSelectedId(copyLayer.id)
  }, [commit, selectedId])

  const remove = useCallback(() => {
    if (!selectedId) return
    commit((d) => removeLayer(d, selectedId))
    setSelectedId(null)
    setEditingId(null)
  }, [commit, selectedId])

  const arrange = (how: Arrange) => selectedId && commit((d) => arrangeLayer(d, selectedId, how))
  const align = (how: AlignOnPage) => selectedId && commit((d) => alignOnPage(d, selectedId, how))

  const startEditing = (id: string) => {
    setSelectedId(id)
    setEditingId(id)
  }

  const stopEditing = useCallback(() => {
    const id = editingId
    setEditingId(null)
    if (!id) return
    const layer = docRef.current.layers.find((l) => l.id === id)
    if (layer?.type === 'text' && !layer.text.trim()) {
      commit((d) => removeLayer(d, id))
      setSelectedId(null)
    }
  }, [commit, editingId])

  useEffect(() => {
    if (!editing) return
    const el = editorRef.current
    if (!el) return
    el.focus()
    el.select()
    // Only when editing starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId])

  // ——— Keyboard ———

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      if (mod && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        e.preventDefault()
        redo()
        return
      }
      const layer = docRef.current.layers.find((l) => l.id === selectedId)
      if (mod && key === 'v' && clipboardRef.current) {
        e.preventDefault()
        const pasted = duplicateLayer(clipboardRef.current, 24 * (docRef.current.width / 1080))
        clipboardRef.current = pasted
        add(pasted)
        return
      }
      if (!layer) return
      if (mod && key === 'd') {
        e.preventDefault()
        duplicate()
      } else if (mod && key === 'c') {
        clipboardRef.current = layer
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        remove()
      } else if (e.key === 'Escape') {
        setSelectedId(null)
      } else if (e.key === 'Enter' && layer.type === 'text') {
        e.preventDefault()
        startEditing(layer.id)
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const step = (e.shiftKey ? 10 : 1) * (docRef.current.width / 1080)
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        commit((d) => updateLayer(d, layer.id, { x: layer.x + dx, y: layer.y + dy }), `nudge:${layer.id}`)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [add, commit, duplicate, redo, remove, selectedId, undo])

  // ——— Pointer on the page ———

  const toDoc = (e: { clientX: number; clientY: number }) => {
    const rect = overlayRef.current!.getBoundingClientRect()
    return { x: (e.clientX - rect.left) / viewScale, y: (e.clientY - rect.top) / viewScale }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || viewScale <= 0) return
    const target = e.target as HTMLElement
    if (target === editorRef.current) return
    if (editingId) stopEditing()
    const p = toDoc(e)
    const handle = target.dataset.handle as Handle | undefined
    const d = docRef.current
    let layer: DesignLayer | null = null
    if (handle && selected) layer = selected
    else {
      // The selected layer keeps the pointer inside its box, even under another layer.
      layer =
        selected && !selected.hidden && hitTestLayer(selected, p) ? selected : hitTest(d, p.x, p.y, 4 / viewScale)
    }
    if (!layer) {
      setSelectedId(null)
      return
    }
    const now = performance.now()
    const tap = lastTapRef.current
    if (!handle && layer.type === 'text' && tap && tap.id === layer.id && now - tap.at < 400) {
      lastTapRef.current = null
      // Keeps the mouse-down from taking focus away from the editor it opens.
      e.preventDefault()
      startEditing(layer.id)
      return
    }
    setSelectedId(layer.id)
    beginGesture()
    dragRef.current = { kind: handle ?? 'move', start: p, layer, box: layerBox(layer), moved: false }
    overlayRef.current?.setPointerCapture(e.pointerId)
    e.preventDefault()
  }

  const hitTestLayer = (layer: DesignLayer, p: { x: number; y: number }) =>
    hitTest({ ...docRef.current, layers: [layer] }, p.x, p.y, 4 / viewScale) !== null

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const p = toDoc(e)
    const dx = p.x - drag.start.x
    const dy = p.y - drag.start.y
    if (!drag.moved && Math.hypot(dx, dy) * viewScale < 3) return
    drag.moved = true
    const { layer, box } = drag
    const d = docRef.current
    const threshold = 6 / viewScale

    if (drag.kind === 'move') {
      const snapped = e.altKey
        ? { x: box.x + dx, y: box.y + dy, guides: [] }
        : snapMove({ x: box.x + dx, y: box.y + dy, w: box.w, h: box.h }, d, threshold)
      setGuides(snapped.guides)
      set(updateLayer(d, layer.id, { x: snapped.x, y: snapped.y }))
      return
    }

    const cx = box.x + box.w / 2
    const cy = box.y + box.h / 2

    if (drag.kind === 'rotate') {
      let angle = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI - 90
      if (angle < -180) angle += 360
      if (e.shiftKey) angle = Math.round(angle / 15) * 15
      else {
        const nearest = Math.round(angle / 45) * 45
        if (Math.abs(angle - nearest) < 4) angle = nearest
      }
      set(updateLayer(d, layer.id, { rotation: Math.round(angle * 10) / 10 }))
      return
    }

    const [sx, sy] = SIGNS[drag.kind]
    const anchor = rotatePoint(cx - (sx * box.w) / 2, cy - (sy * box.h) / 2, cx, cy, layer.rotation)
    const v = rotatePoint(p.x, p.y, anchor.x, anchor.y, -layer.rotation)
    const lx = v.x - anchor.x
    const ly = v.y - anchor.y
    const minSide = 8 / viewScale
    let w = box.w
    let h = box.h
    let factor = 1
    const corner = sx !== 0 && sy !== 0
    if (corner && !(e.shiftKey && layer.type === 'shape')) {
      const ux = sx * box.w
      const uy = sy * box.h
      factor = Math.max(minSide / Math.min(box.w, box.h), (lx * ux + ly * uy) / (ux * ux + uy * uy))
      w = box.w * factor
      h = box.h * factor
    } else {
      if (sx !== 0) w = Math.max(layer.type === 'text' ? (layer as TextLayer).size * 0.6 : minSide, lx * sx)
      if (sy !== 0) h = Math.max(minSide, ly * sy)
    }
    const center = rotatePoint(anchor.x + (sx * w) / 2, anchor.y + (sy * h) / 2, anchor.x, anchor.y, layer.rotation)
    const patch: Partial<DesignLayer> = { x: center.x - w / 2, y: center.y - h / 2, w, h }
    if (layer.type === 'text' && corner) {
      const t = layer
      Object.assign(patch, {
        size: Math.max(2, t.size * factor),
        stroke: t.stroke ? { ...t.stroke, width: t.stroke.width * factor } : null,
        shadow: t.shadow ? { ...t.shadow, blur: t.shadow.blur * factor, x: t.shadow.x * factor, y: t.shadow.y * factor } : null,
      })
    }
    set(updateLayer(d, layer.id, patch))
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    setGuides([])
    overlayRef.current?.releasePointerCapture?.(e.pointerId)
    endGesture()
    if (!drag.moved && drag.kind === 'move') lastTapRef.current = { id: drag.layer.id, at: performance.now() }
  }

  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === editorRef.current || editingId) return
    const p = toDoc(e)
    // The selected text wins over whatever sits on top of it.
    const hit = selected && hitTestLayer(selected, p) ? selected : hitTest(docRef.current, p.x, p.y, 4 / viewScale)
    if (hit?.type === 'text') startEditing(hit.id)
  }

  // ——— Export ———

  const messages = useMemo(
    () => ({
      exportedOne: tx.exportedOne,
      exportedZip: () => tx.exportedOne,
      exportFailed: tx.exportFailed,
      shareFailed: tx.shareFailed,
    }),
    [tx],
  )
  const slideExport = useSlideExport(onNotify, coarse, messages)
  const exportRef = useRef(exportSettings)
  exportRef.current = exportSettings

  const runExport = useCallback(() => {
    void slideExport.run(async (progress) => {
      const d = docRef.current
      const settings = exportRef.current
      const size = clampCanvasSize(d.width * settings.scale, d.height * settings.scale)
      const scale = size.width / d.width
      const texts = d.layers.filter((l): l is TextLayer => l.type === 'text')
      await Promise.all(texts.map((l) => ensureFont(l.font, l.weight, l.italic, displayText(l))))
      resetTextLayoutCache()

      const ids = designPhotoIds(d)
      const total = ids.length + 1
      const loader = createExportLoader(photoById)
      const tiles = new Map<string, HTMLCanvasElement>()
      for (const [index, id] of ids.entries()) {
        let needW = d.background.photoId === id ? d.width : 0
        let needH = d.background.photoId === id ? d.height : 0
        for (const l of d.layers) {
          if (l.type === 'image' && l.photoId === id) {
            needW = Math.max(needW, l.w)
            needH = Math.max(needH, l.h)
          }
        }
        const item = await loader(id)
        if (item) {
          const tile = await developForBox(item, Math.ceil(needW * scale), Math.ceil(needH * scale), 1)
          if (tile) tiles.set(id, tile)
        }
        progress(index + 1, total)
      }

      const canvas = document.createElement('canvas')
      canvas.width = size.width
      canvas.height = size.height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas')
      paintDesign(ctx, d, {
        scale,
        images: (id) => {
          const tile = tiles.get(id)
          return tile ? { image: tile, width: tile.width, height: tile.height } : null
        },
      })
      const mime = settings.format === 'png' ? 'image/png' : 'image/jpeg'
      try {
        const blob = await canvasToBlob(canvas, mime, settings.quality)
        progress(total, total)
        const name = `lightframes-design-${new Date().toISOString().slice(0, 10)}.${settings.format === 'png' ? 'png' : 'jpg'}`
        return [new File([blob], name, { type: mime })]
      } finally {
        canvas.width = 0
        canvas.height = 0
        for (const tile of tiles.values()) {
          tile.width = 0
          tile.height = 0
        }
      }
    })
  }, [photoById, slideExport])

  useEffect(() => {
    if (!apiRef) return
    apiRef.current = { exportSlides: runExport }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, runExport])

  const changeExport = (patch: Partial<ExportSettings>) => {
    setExportSettings((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(EXPORT_KEY, JSON.stringify(next))
      } catch {
        // Keep it for this visit.
      }
      return next
    })
  }

  // ——— Rendering ———

  const selectedBox = selected && !editing ? layerBox(selected) : null
  const handles: Handle[] = selected
    ? selected.type === 'text'
      ? ['nw', 'ne', 'se', 'sw', 'e', 'w', 'rotate']
      : ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w', 'rotate']
    : []

  const layerName = (layer: DesignLayer) =>
    layer.type === 'text'
      ? layer.text.split('\n')[0]!.slice(0, 28) || tx.layerNames.text
      : layer.type === 'shape'
        ? tx.shapeNames[layer.shape]
        : (photoById.get(layer.photoId)?.name ?? tx.layerNames.image)

  const library = (
    <aside className="design-library" aria-label={tx.region}>
      <div className="design-tabs" role="tablist">
        {(
          [
            ['text', tx.tabText],
            ['elements', tx.tabElements],
            ['background', tx.tabBackground],
            ['layers', tx.tabLayers],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'design-tab design-tab--active' : 'design-tab'}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="design-library__scroll">
        {tab === 'text' && (
          <>
            <button
              type="button"
              className="design-add design-add--heading"
              onClick={() => void addText({ text: tx.addHeading, font: 'Montserrat', weight: 800, size: 96 * unit, lineHeight: 1.1 })}
            >
              {tx.addHeading}
            </button>
            <button
              type="button"
              className="design-add design-add--sub"
              onClick={() => void addText({ text: tx.addSubheading, font: 'Montserrat', weight: 600, size: 56 * unit })}
            >
              {tx.addSubheading}
            </button>
            <button
              type="button"
              className="design-add design-add--body"
              onClick={() => void addText({ text: tx.addBody, font: 'Inter', weight: 400, size: 34 * unit, lineHeight: 1.4 })}
            >
              {tx.addBody}
            </button>
            <h3 className="design-heading">{tx.styles}</h3>
            <div className="design-styles">
              {textPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="design-style"
                  onClick={() => void addText({ align: 'center', ...preset.patch })}
                >
                  <span style={preset.style}>{preset.label}</span>
                </button>
              ))}
            </div>
            <p className="field-hint">{tx.privacy}</p>
          </>
        )}

        {tab === 'elements' && (
          <>
            <h3 className="design-heading">{tx.shapes}</h3>
            <div className="design-grid">
              {SHAPE_KINDS.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className="design-tile"
                  title={tx.shapeNames[shape]}
                  aria-label={tx.shapeNames[shape]}
                  onClick={() => addShape(shape)}
                >
                  <ShapeIcon shape={shape} />
                </button>
              ))}
            </div>
            <h3 className="design-heading">{tx.gradients}</h3>
            <div className="design-grid">
              {GRADIENT_PRESETS.map((pair, i) => (
                <button
                  key={pair.join()}
                  type="button"
                  className="design-tile design-tile--swatch"
                  style={{
                    background:
                      i % 2 === 0
                        ? `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`
                        : `radial-gradient(circle, ${pair[0]}, ${pair[1]})`,
                  }}
                  aria-label={`${tx.gradients} ${pair[0]} → ${pair[1]}`}
                  onClick={() =>
                    addShape(i % 2 === 0 ? 'rounded' : 'ellipse', {
                      fill: gradientFill(pair, i % 2 === 0 ? 'linear' : 'radial'),
                    })
                  }
                />
              ))}
            </div>
            <h3 className="design-heading">{tx.overlays}</h3>
            <div className="design-grid design-grid--wide">
              {(
                [
                  ['fadeBottom', 'linear-gradient(180deg, transparent, rgba(0,0,0,.8))'],
                  ['fadeTop', 'linear-gradient(0deg, transparent, rgba(0,0,0,.8))'],
                  ['vignette', 'radial-gradient(circle, transparent 30%, rgba(0,0,0,.75))'],
                  ['darken', 'rgba(0,0,0,.4)'],
                ] as const
              ).map(([kind, css]) => (
                <button
                  key={kind}
                  type="button"
                  className="design-tile design-tile--overlay"
                  onClick={() => addOverlay(kind)}
                >
                  <span className="design-tile__art" style={{ background: `${css}, #8a9a86` }} aria-hidden="true" />
                  <span className="design-tile__label">{tx.overlayNames[kind]}</span>
                </button>
              ))}
            </div>
            <h3 className="design-heading">{tx.photos}</h3>
            {photos.length === 0 ? (
              <>
                <p className="field-hint">{tx.noPhotos}</p>
                <button type="button" className="btn btn--sm" onClick={() => void onOpen()}>
                  {tx.openPhotos}
                </button>
              </>
            ) : (
              <>
                <p className="field-hint">{tx.photosHint}</p>
                <div className="design-photos">
                  {photos.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      className="design-photo"
                      title={photo.name}
                      onClick={() => void addPhoto(photo)}
                    >
                      <img src={photo.thumbnailUrl} alt={photo.name} draggable={false} />
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {tab === 'background' && (
          <>
            <h3 className="design-heading">{tx.backgroundPhoto}</h3>
            <div className="design-photos">
              <button
                type="button"
                className={doc.background.photoId ? 'design-photo design-photo--none' : 'design-photo design-photo--none design-photo--active'}
                aria-pressed={!doc.background.photoId}
                onClick={() => setBackgroundPhoto(null)}
              >
                {tx.noPhoto}
              </button>
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  className={doc.background.photoId === photo.id ? 'design-photo design-photo--active' : 'design-photo'}
                  aria-pressed={doc.background.photoId === photo.id}
                  title={photo.name}
                  onClick={() => setBackgroundPhoto(photo.id)}
                >
                  <img src={photo.thumbnailUrl} alt={photo.name} draggable={false} />
                </button>
              ))}
            </div>
            {photos.length === 0 && (
              <button type="button" className="btn btn--sm" onClick={() => void onOpen()}>
                {tx.openPhotos}
              </button>
            )}
            {doc.background.photoId && (
              <>
                <h3 className="design-heading">{tx.fit}</h3>
                <Segmented
                  label={tx.fit}
                  value={doc.background.fit}
                  options={[
                    ['cover', tx.fitCover],
                    ['contain', tx.fitContain],
                  ]}
                  onChange={(fit) => commit((d) => ({ ...d, background: { ...d.background, fit } }))}
                />
              </>
            )}
            <h3 className="design-heading">{tx.pageColor}</h3>
            <FillEditor
              label={tx.pageColor}
              value={doc.background.fill}
              onChange={(fill, key) =>
                fill && commit((d) => ({ ...d, background: { ...d.background, fill } }), `page:${key}`)
              }
            />
          </>
        )}

        {tab === 'layers' && (
          <>
            {doc.layers.length === 0 && <p className="field-hint">{tx.noLayers}</p>}
            <ul className="design-layers">
              {[...doc.layers].reverse().map((layer) => (
                <li key={layer.id}>
                  <div className={layer.id === selectedId ? 'design-layer design-layer--active' : 'design-layer'}>
                    <button type="button" className="design-layer__name" onClick={() => setSelectedId(layer.id)}>
                      <span className="design-layer__kind">{tx.layerNames[layer.type]}</span>
                      <span
                        className="design-layer__label"
                        style={layer.type === 'text' ? { fontFamily: `"${layer.font}", system-ui` } : undefined}
                      >
                        {layerName(layer)}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--icon"
                      title={layer.hidden ? tx.show : tx.hide}
                      aria-label={layer.hidden ? tx.show : tx.hide}
                      aria-pressed={Boolean(layer.hidden)}
                      onClick={() => patchLayer(layer.id, { hidden: !layer.hidden })}
                    >
                      <Icon>
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        {layer.hidden ? <path d="m3 3 18 18" /> : <circle cx="12" cy="12" r="3" />}
                      </Icon>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  )

  const stage = (
    <main className="stage design-stage">
      <div className="design-topbar" role="toolbar" aria-label={tx.region}>
        <button type="button" className="btn btn--icon" onClick={undo} disabled={pastRef.current.length === 0} title={tx.undo} aria-label={tx.undo}>
          <Icon>
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
          </Icon>
        </button>
        <button type="button" className="btn btn--icon" onClick={redo} disabled={futureRef.current.length === 0} title={tx.redo} aria-label={tx.redo}>
          <Icon>
            <path d="m15 14 5-5-5-5" />
            <path d="M20 9H10a6 6 0 0 0 0 12h3" />
          </Icon>
        </button>
        {selected && (
          <>
            <span className="design-topbar__sep" />
            {selected.type === 'text' && (
              <button type="button" className="btn btn--sm" onClick={() => startEditing(selected.id)}>
                {tx.editText}
              </button>
            )}
            <button type="button" className="btn btn--icon" onClick={() => arrange('forward')} title={tx.forward} aria-label={tx.forward}>
              <Icon>
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M4 16V6a2 2 0 0 1 2-2h10" />
              </Icon>
            </button>
            <button type="button" className="btn btn--icon" onClick={() => arrange('backward')} title={tx.backward} aria-label={tx.backward}>
              <Icon>
                <rect x="4" y="4" width="12" height="12" rx="2" />
                <path d="M20 8v10a2 2 0 0 1-2 2H8" />
              </Icon>
            </button>
            <button type="button" className="btn btn--icon" onClick={duplicate} title={tx.duplicate} aria-label={tx.duplicate}>
              <Icon>
                <rect x="8" y="8" width="13" height="13" rx="2" />
                <path d="M4 16a2 2 0 0 1-1-1.73V5a2 2 0 0 1 2-2h9.27A2 2 0 0 1 16 4" />
              </Icon>
            </button>
            <button type="button" className="btn btn--icon" onClick={remove} title={tx.remove} aria-label={tx.remove}>
              <Icon>
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
              </Icon>
            </button>
          </>
        )}
      </div>
      <div className="design-host" ref={hostRef}>
        {viewScale > 0 && (
          <div className="design-frame" style={{ width: frameW, height: frameH }}>
            <canvas ref={canvasRef} className="design-canvas" style={{ width: frameW, height: frameH }} />
            <div
              ref={overlayRef}
              className="design-overlay"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onDoubleClick={onDoubleClick}
            >
              {guides.map((g) => (
                <span
                  key={`${g.axis}${g.at}`}
                  className={`design-guide design-guide--${g.axis}`}
                  style={g.axis === 'x' ? { left: g.at * viewScale } : { top: g.at * viewScale }}
                />
              ))}
              {selected && selectedBox && (
                <div
                  className="design-selection"
                  style={{
                    left: selectedBox.x * viewScale,
                    top: selectedBox.y * viewScale,
                    width: selectedBox.w * viewScale,
                    height: selectedBox.h * viewScale,
                    transform: `rotate(${selected.rotation}deg)`,
                  }}
                >
                  {handles.map((h) => (
                    <span key={h} data-handle={h} className={`design-handle design-handle--${h}`} />
                  ))}
                </div>
              )}
              {editing && <TextEditor layer={editing} scale={viewScale} editorRef={editorRef} onDone={stopEditing} onText={(text) => patchLayer(editing.id, { text }, 'text')} placeholder={tx.textPlaceholder} />}
            </div>
          </div>
        )}
        {doc.layers.length === 0 && <p className="design-empty">{tx.emptyStage}</p>}
      </div>
      <ExportStatus
        progress={slideExport.progress}
        ready={slideExport.ready}
        onSave={() => void slideExport.save()}
        onShare={() => void slideExport.share()}
        strings={strings}
      />
    </main>
  )

  const props = (
    <aside ref={propsRef} className="sidebar design-props" aria-label={tx.region}>
      <div className="sidebar__scroll">
        {selected ? (
          <LayerProperties
            key={selected.id}
            layer={selected}
            onPatch={(patch, key) => patchLayer(selected.id, patch, key)}
            onArrange={arrange}
            onAlign={align}
            onNotify={onNotify}
          />
        ) : (
          <section className="panel design-panel">
            <h2 className="adjust-group__title">{tx.page}</h2>
            <p className="field-hint">{tx.selectHint}</p>
            <h3 className="design-heading">{tx.format}</h3>
            <div className="design-aspects" role="group" aria-label={tx.format}>
              {DESIGN_ASPECT_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={doc.aspect === id ? 'design-aspect design-aspect--active' : 'design-aspect'}
                  aria-pressed={doc.aspect === id}
                  onClick={() => setAspect(id)}
                >
                  <span className="design-aspect__name">{tx.aspectNames[id]}</span>
                  {id !== 'photo' && <span className="design-aspect__ratio">{id}</span>}
                </button>
              ))}
            </div>
            <h3 className="design-heading">{tx.exportHeading}</h3>
            <Segmented
              label={tx.exportFile}
              value={exportSettings.format}
              options={[
                ['jpeg', 'JPEG'],
                ['png', 'PNG'],
              ]}
              onChange={(format) => changeExport({ format })}
            />
            <Segmented
              label={tx.exportSize}
              value={exportSettings.scale}
              options={([1, 2, 3] as const).map((s) => {
                const size = clampCanvasSize(doc.width * s, doc.height * s)
                return [s, `${size.width}×${size.height}`] as const
              })}
              onChange={(scale) => changeExport({ scale })}
            />
            {exportSettings.format === 'jpeg' && (
              <Slider
                label={tx.quality}
                value={Math.round(exportSettings.quality * 100)}
                min={50}
                max={100}
                step={1}
                defaultValue={92}
                format={(v) => `${Math.round(v)}%`}
                onChange={(v) => changeExport({ quality: v / 100 })}
              />
            )}
            <button type="button" className="btn btn--accent design-export" onClick={runExport} disabled={Boolean(slideExport.progress)}>
              {tx.exportButton}
            </button>
            {doc.layers.length > 0 && (
              <button
                type="button"
                className="btn btn--sm btn--ghost design-clear"
                onClick={() => {
                  commit((d) => ({ ...d, layers: [] }))
                  setSelectedId(null)
                }}
              >
                {tx.clear}
              </button>
            )}
            {!coarse && <p className="field-hint">{tx.shortcuts}</p>}
          </section>
        )}
      </div>
    </aside>
  )

  return (
    <div className="workspace design">
      {library}
      {stage}
      {props}
    </div>
  )
}

/** Typing straight on the page: a textarea laid over the text, in its font and size. */
function TextEditor({
  layer,
  scale,
  editorRef,
  onDone,
  onText,
  placeholder,
}: {
  layer: TextLayer
  scale: number
  editorRef: React.RefObject<HTMLTextAreaElement | null>
  onDone: () => void
  onText: (text: string) => void
  placeholder: string
}) {
  const box = layerBox(layer)
  const fill = fillSwatch(layer.fill ?? (layer.stroke ? { kind: 'solid', color: layer.stroke.color } : null))
  return (
    <textarea
      ref={editorRef}
      className="design-editor"
      value={layer.text}
      placeholder={placeholder}
      spellCheck
      style={{
        left: box.x * scale,
        top: box.y * scale,
        width: box.w * scale,
        height: Math.max(box.h, layer.size * layer.lineHeight) * scale,
        transform: `rotate(${layer.rotation}deg)`,
        fontFamily: `"${layer.font}", system-ui, sans-serif`,
        fontWeight: layer.weight,
        fontStyle: layer.italic ? 'italic' : 'normal',
        fontSize: layer.size * scale,
        lineHeight: `${layer.size * layer.lineHeight * scale}px`,
        letterSpacing: `${layer.letterSpacing * layer.size * scale}px`,
        textAlign: layer.align,
        textTransform: layer.uppercase ? 'uppercase' : 'none',
        color: fill,
        caretColor: fill,
      }}
      onChange={(e) => onText(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
          e.preventDefault()
          onDone()
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  )
}

type EffectId = 'none' | 'shadow' | 'lift' | 'neon' | 'outline' | 'hollow' | 'highlight'

function textEffect(layer: TextLayer, effect: EffectId): Partial<TextLayer> {
  const color = fillSwatch(layer.fill ?? (layer.stroke ? { kind: 'solid', color: layer.stroke.color } : null))
  const solid: DesignFill = layer.fill ?? { kind: 'solid', color }
  const dark = (() => {
    const hex = color.replace('#', '')
    const n = Number.parseInt(hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex.slice(0, 6), 16)
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
    return lum < 140
  })()
  switch (effect) {
    case 'none':
      return { shadow: null, stroke: null, highlight: null, fill: solid }
    case 'shadow':
      return { shadow: { color: '#000000', alpha: 0.5, blur: layer.size * 0.12, x: layer.size * 0.05, y: layer.size * 0.05 }, fill: solid }
    case 'lift':
      return { shadow: { color: '#000000', alpha: 0.35, blur: layer.size * 0.45, x: 0, y: layer.size * 0.15 }, fill: solid }
    case 'neon':
      return { shadow: { color, alpha: 1, blur: layer.size * 0.3, x: 0, y: 0 }, fill: solid, stroke: null, highlight: null }
    case 'outline':
      return { stroke: { color: dark ? '#ffffff' : '#000000', width: Math.max(1, layer.size * 0.035) }, fill: solid }
    case 'hollow':
      return { fill: null, stroke: { color, width: Math.max(1, layer.size * 0.025) }, highlight: null }
    case 'highlight':
      return { highlight: { color: dark ? '#ffffff' : '#000000', alpha: 1, padding: 0.35, radius: 0.25 }, fill: solid }
  }
}

function LayerProperties({
  layer,
  onPatch,
  onArrange,
  onAlign,
  onNotify,
}: {
  layer: DesignLayer
  onPatch: (patch: Partial<DesignLayer>, key?: string) => void
  onArrange: (how: Arrange) => void
  onAlign: (how: AlignOnPage) => void
  onNotify: Notify
}) {
  const { copy } = useEditorLang()
  const tx = copy.design
  const font = layer.type === 'text' ? fontByFamily(layer.font) : undefined
  const sizeMax = layer.type === 'text' ? Math.max(400, Math.ceil(layer.size * 1.5)) : 400

  return (
    <section className="panel design-panel">
      <h2 className="adjust-group__title">{tx.layerNames[layer.type]}</h2>

      {layer.type === 'text' && (
        <>
          <textarea
            className="design-textarea"
            value={layer.text}
            rows={3}
            aria-label={tx.text}
            placeholder={tx.textPlaceholder}
            onChange={(e) => onPatch({ text: e.target.value }, 'text')}
          />
          <h3 className="design-heading">{tx.font}</h3>
          <FontPicker
            value={layer.font}
            onNotify={onNotify}
            onChange={(family) => {
              const next = fontByFamily(family)
              onPatch({
                font: family,
                weight: nearestWeight(next, layer.weight),
                italic: next?.italic ? layer.italic : false,
              })
            }}
          />
          {font && font.weights.length > 1 && (
            <Segmented
              label={tx.weight}
              value={nearestWeight(font, layer.weight)}
              options={font.weights.map((w) => [w, String(w)] as const)}
              onChange={(weight) => onPatch({ weight })}
            />
          )}
          <div className="design-toggles">
            <Segmented
              label={tx.align}
              value={layer.align}
              options={[
                ['left', tx.alignLeft],
                ['center', tx.alignCenter],
                ['right', tx.alignRight],
              ]}
              onChange={(align) => onPatch({ align })}
            />
            <div className="design-toggles__row">
              {(!font || font.italic) && (
                <button
                  type="button"
                  className={layer.italic ? 'btn btn--sm btn--on' : 'btn btn--sm'}
                  aria-pressed={layer.italic}
                  onClick={() => onPatch({ italic: !layer.italic })}
                >
                  <em>{tx.italic}</em>
                </button>
              )}
              <button
                type="button"
                className={layer.uppercase ? 'btn btn--sm btn--on' : 'btn btn--sm'}
                aria-pressed={layer.uppercase}
                onClick={() => onPatch({ uppercase: !layer.uppercase })}
              >
                {tx.uppercase}
              </button>
            </div>
          </div>
          <Slider
            label={tx.size}
            value={Math.round(layer.size)}
            min={6}
            max={sizeMax}
            step={1}
            onChange={(size) => onPatch({ size }, 'size')}
          />
          <Slider
            label={tx.lineHeight}
            value={layer.lineHeight}
            min={0.7}
            max={2.5}
            step={0.05}
            defaultValue={1.2}
            onChange={(lineHeight) => onPatch({ lineHeight }, 'line-height')}
          />
          <Slider
            label={tx.letterSpacing}
            value={Math.round(layer.letterSpacing * 100)}
            min={-10}
            max={60}
            step={1}
            defaultValue={0}
            onChange={(v) => onPatch({ letterSpacing: v / 100 }, 'letter-spacing')}
          />
          <h3 className="design-heading">{tx.fill}</h3>
          <FillEditor
            label={tx.fill}
            value={layer.fill}
            allowNone={Boolean(layer.stroke)}
            onChange={(fill, key) => onPatch({ fill }, key)}
          />
          <h3 className="design-heading">{tx.effects}</h3>
          <div className="design-effects">
            {(['none', 'shadow', 'lift', 'neon', 'outline', 'hollow', 'highlight'] as const).map((effect) => (
              <button key={effect} type="button" className="btn btn--sm" onClick={() => onPatch(textEffect(layer, effect))}>
                {tx.effectNames[effect]}
              </button>
            ))}
          </div>
          {layer.stroke && (
            <div className="design-sub">
              <span className="design-label">{tx.outline}</span>
              <ColorRow
                value={layer.stroke.color}
                label={tx.outline}
                onChange={(color) => onPatch({ stroke: { ...layer.stroke!, color } }, 'stroke-color')}
              />
              <Slider
                label={tx.width}
                value={Math.round(layer.stroke.width * 10) / 10}
                min={0}
                max={Math.max(20, Math.ceil(layer.size * 0.15))}
                step={0.5}
                onChange={(width) => onPatch({ stroke: { ...layer.stroke!, width } }, 'stroke-width')}
              />
            </div>
          )}
          {layer.highlight && (
            <div className="design-sub">
              <span className="design-label">{tx.highlight}</span>
              <ColorRow
                value={layer.highlight.color}
                label={tx.highlight}
                onChange={(color) => onPatch({ highlight: { ...layer.highlight!, color } }, 'hl-color')}
              />
              <Slider
                label={tx.padding}
                value={Math.round(layer.highlight.padding * 100)}
                min={0}
                max={100}
                step={1}
                onChange={(v) => onPatch({ highlight: { ...layer.highlight!, padding: v / 100 } }, 'hl-pad')}
              />
              <Slider
                label={tx.roundness}
                value={Math.round(layer.highlight.radius * 100)}
                min={0}
                max={100}
                step={1}
                onChange={(v) => onPatch({ highlight: { ...layer.highlight!, radius: v / 100 } }, 'hl-radius')}
              />
              <Slider
                label={tx.opacityShort}
                value={Math.round(layer.highlight.alpha * 100)}
                min={0}
                max={100}
                step={1}
                onChange={(v) => onPatch({ highlight: { ...layer.highlight!, alpha: v / 100 } }, 'hl-alpha')}
              />
            </div>
          )}
        </>
      )}

      {layer.type === 'shape' && (
        <>
          <h3 className="design-heading">{tx.fill}</h3>
          <FillEditor label={tx.fill} value={layer.fill} allowNone onChange={(fill, key) => onPatch({ fill }, key)} />
          {(layer.shape === 'rect' || layer.shape === 'rounded') && (
            <Slider
              label={tx.cornerRadius}
              value={Math.round(layer.radius)}
              min={0}
              max={Math.round(Math.min(layer.w, layer.h) / 2)}
              step={1}
              defaultValue={0}
              onChange={(radius) => onPatch({ radius }, 'radius')}
            />
          )}
        </>
      )}

      {layer.type === 'image' && (
        <Slider
          label={tx.cornerRadius}
          value={Math.round(layer.radius)}
          min={0}
          max={Math.round(Math.min(layer.w, layer.h) / 2)}
          step={1}
          defaultValue={0}
          onChange={(radius) => onPatch({ radius }, 'radius')}
        />
      )}

      {layer.type !== 'text' && !(layer.type === 'shape' && layer.shape === 'line') && (
        <>
          <h3 className="design-heading">{tx.border}</h3>
          <Slider
            label={tx.width}
            value={Math.round((layer.stroke?.width ?? 0) * 10) / 10}
            min={0}
            max={40}
            step={0.5}
            defaultValue={0}
            onChange={(width) =>
              onPatch({ stroke: width > 0 ? { color: layer.stroke?.color ?? '#ffffff', width } : null }, 'stroke-width')
            }
          />
          {layer.stroke && (
            <ColorRow
              value={layer.stroke.color}
              label={tx.border}
              onChange={(color) => onPatch({ stroke: { ...layer.stroke!, color } }, 'stroke-color')}
            />
          )}
        </>
      )}

      <h3 className="design-heading">{tx.shadow}</h3>
      <Slider
        label={tx.blur}
        value={Math.round(layer.shadow?.blur ?? 0)}
        min={0}
        max={120}
        step={1}
        defaultValue={0}
        onChange={(blur) =>
          onPatch({ shadow: blur > 0 || layer.shadow ? { ...(layer.shadow ?? DEFAULT_SHADOW), blur } : null }, 'shadow-blur')
        }
      />
      {layer.shadow && (
        <div className="design-sub">
          <Slider
            label={tx.offsetX}
            value={Math.round(layer.shadow.x)}
            min={-80}
            max={80}
            step={1}
            defaultValue={0}
            onChange={(x) => onPatch({ shadow: { ...layer.shadow!, x } }, 'shadow-x')}
          />
          <Slider
            label={tx.offsetY}
            value={Math.round(layer.shadow.y)}
            min={-80}
            max={80}
            step={1}
            defaultValue={0}
            onChange={(y) => onPatch({ shadow: { ...layer.shadow!, y } }, 'shadow-y')}
          />
          <Slider
            label={tx.opacityShort}
            value={Math.round(layer.shadow.alpha * 100)}
            min={0}
            max={100}
            step={1}
            onChange={(v) => onPatch({ shadow: { ...layer.shadow!, alpha: v / 100 } }, 'shadow-alpha')}
          />
          <ColorRow
            value={layer.shadow.color}
            label={tx.shadow}
            onChange={(color) => onPatch({ shadow: { ...layer.shadow!, color } }, 'shadow-color')}
          />
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => onPatch({ shadow: null })}>
            {tx.effectNames.none}
          </button>
        </div>
      )}

      <h3 className="design-heading">{tx.opacity}</h3>
      <Slider
        label={tx.opacity}
        value={Math.round(layer.opacity * 100)}
        min={0}
        max={100}
        step={1}
        defaultValue={100}
        format={(v) => `${Math.round(v)}%`}
        onChange={(v) => onPatch({ opacity: v / 100 }, 'opacity')}
      />
      <Slider
        label={tx.rotation}
        value={Math.round(layer.rotation)}
        min={-180}
        max={180}
        step={1}
        defaultValue={0}
        format={(v) => `${Math.round(v)}°`}
        onChange={(rotation) => onPatch({ rotation }, 'rotation')}
      />

      <h3 className="design-heading">{tx.arrange}</h3>
      <div className="design-buttons">
        <button type="button" className="btn btn--sm" onClick={() => onArrange('front')}>
          {tx.toFront}
        </button>
        <button type="button" className="btn btn--sm" onClick={() => onArrange('forward')}>
          {tx.forward}
        </button>
        <button type="button" className="btn btn--sm" onClick={() => onArrange('backward')}>
          {tx.backward}
        </button>
        <button type="button" className="btn btn--sm" onClick={() => onArrange('back')}>
          {tx.toBack}
        </button>
      </div>
      <h3 className="design-heading">{tx.alignPage}</h3>
      <div className="design-align" role="group" aria-label={tx.alignPage}>
        {(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const).map((how) => (
          <button
            key={how}
            type="button"
            className="btn btn--icon"
            title={tx.pageAlign[how]}
            aria-label={tx.pageAlign[how]}
            onClick={() => onAlign(how)}
          >
            <AlignIcon how={how} />
          </button>
        ))}
      </div>
    </section>
  )
}

function AlignIcon({ how }: { how: AlignOnPage }) {
  const paths: Record<AlignOnPage, ReactNode> = {
    left: (
      <>
        <path d="M4 3v18" />
        <rect x="7" y="6" width="12" height="4" rx="1" />
        <rect x="7" y="14" width="7" height="4" rx="1" />
      </>
    ),
    center: (
      <>
        <path d="M12 3v18" />
        <rect x="5" y="6" width="14" height="4" rx="1" />
        <rect x="8" y="14" width="8" height="4" rx="1" />
      </>
    ),
    right: (
      <>
        <path d="M20 3v18" />
        <rect x="5" y="6" width="12" height="4" rx="1" />
        <rect x="10" y="14" width="7" height="4" rx="1" />
      </>
    ),
    top: (
      <>
        <path d="M3 4h18" />
        <rect x="6" y="7" width="4" height="12" rx="1" />
        <rect x="14" y="7" width="4" height="7" rx="1" />
      </>
    ),
    middle: (
      <>
        <path d="M3 12h18" />
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="8" width="4" height="8" rx="1" />
      </>
    ),
    bottom: (
      <>
        <path d="M3 20h18" />
        <rect x="6" y="5" width="4" height="12" rx="1" />
        <rect x="14" y="10" width="4" height="7" rx="1" />
      </>
    ),
  }
  return <Icon>{paths[how]}</Icon>
}
