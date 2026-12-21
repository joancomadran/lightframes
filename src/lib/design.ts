import { uid } from './uid'

/**
 * The Text studio: text, shapes, gradients and photos layered over a photo, Canva style.
 * Everything is in document pixels (the 1× export size). The same paint function draws the
 * on-screen preview and the export, so what you see is what you get.
 */

export type GradientStop = { color: string; alpha: number }

export type DesignFill =
  | { kind: 'solid'; color: string }
  | { kind: 'linear'; stops: [GradientStop, GradientStop]; angle: number }
  | { kind: 'radial'; stops: [GradientStop, GradientStop] }

export type DesignShadow = { color: string; alpha: number; blur: number; x: number; y: number }
export type DesignStroke = { color: string; width: number }
export type TextHighlight = { color: string; alpha: number; padding: number; radius: number }

type LayerBase = {
  id: string
  /** Top-left corner of the unrotated box. */
  x: number
  y: number
  w: number
  /** Ignored for text: its height follows the wrapped lines. */
  h: number
  /** Degrees, clockwise, around the box centre. */
  rotation: number
  opacity: number
  shadow: DesignShadow | null
  hidden?: boolean
}

export type TextAlign = 'left' | 'center' | 'right'

export type TextLayer = LayerBase & {
  type: 'text'
  text: string
  font: string
  weight: number
  italic: boolean
  size: number
  /** Multiple of the font size. */
  lineHeight: number
  /** Fraction of the font size added between letters. */
  letterSpacing: number
  align: TextAlign
  uppercase: boolean
  /** null draws only the outline (hollow text). */
  fill: DesignFill | null
  stroke: DesignStroke | null
  highlight: TextHighlight | null
}

export const SHAPE_KINDS = ['rect', 'rounded', 'ellipse', 'triangle', 'star', 'heart', 'line'] as const
export type ShapeKind = (typeof SHAPE_KINDS)[number]

export type ShapeLayer = LayerBase & {
  type: 'shape'
  shape: ShapeKind
  fill: DesignFill | null
  stroke: DesignStroke | null
  /** Corner radius for rectangles, in document px. */
  radius: number
}

export type ImageLayer = LayerBase & {
  type: 'image'
  photoId: string
  radius: number
  stroke: DesignStroke | null
}

export type DesignLayer = TextLayer | ShapeLayer | ImageLayer

export const DESIGN_ASPECT_IDS = ['photo', '1:1', '4:5', '9:16', '16:9'] as const
export type DesignAspectId = (typeof DESIGN_ASPECT_IDS)[number]

export type DesignBackground = {
  photoId: string | null
  /** cover fills the frame; contain shows the whole photo over the fill. */
  fit: 'cover' | 'contain'
  fill: DesignFill
}

export type DesignDoc = {
  version: 1
  aspect: DesignAspectId
  width: number
  height: number
  background: DesignBackground
  /** Bottom to top. */
  layers: DesignLayer[]
}

/** Long edge of the "Photo" format at 1×. */
export const PHOTO_LONG_EDGE = 1920

const FIXED_ASPECTS: Record<Exclude<DesignAspectId, 'photo'>, { width: number; height: number }> = {
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
}

/** Document size for a format; "photo" follows the background photo's own proportions. */
export function aspectSize(aspect: DesignAspectId, photoRatio?: number | null): { width: number; height: number } {
  if (aspect !== 'photo') return FIXED_ASPECTS[aspect]
  const ratio = photoRatio && Number.isFinite(photoRatio) && photoRatio > 0 ? photoRatio : 4 / 5
  return ratio >= 1
    ? { width: PHOTO_LONG_EDGE, height: Math.round(PHOTO_LONG_EDGE / ratio) }
    : { width: Math.round(PHOTO_LONG_EDGE * ratio), height: PHOTO_LONG_EDGE }
}

export function createDesignDoc(photoId: string | null, photoRatio?: number | null): DesignDoc {
  const aspect: DesignAspectId = photoId ? 'photo' : '4:5'
  const { width, height } = aspectSize(aspect, photoRatio)
  return {
    version: 1,
    aspect,
    width,
    height,
    background: { photoId, fit: 'cover', fill: { kind: 'solid', color: '#f3ede2' } },
    layers: [],
  }
}

/**
 * New page size; layers keep their place relative to the page and scale with its width,
 * so a 4:5 design still reads as the same design in 9:16.
 */
export function resizeDoc(doc: DesignDoc, width: number, height: number, aspect = doc.aspect): DesignDoc {
  if (width === doc.width && height === doc.height) return aspect === doc.aspect ? doc : { ...doc, aspect }
  const sx = width / doc.width
  const sy = height / doc.height
  const s = Math.min(sx, sy)
  const layers = doc.layers.map((layer) => {
    const cx = (layer.x + layer.w / 2) * sx
    const cy = (layer.y + layer.h / 2) * sy
    const w = layer.w * s
    const h = layer.h * s
    const scaled = { ...layer, x: cx - w / 2, y: cy - h / 2, w, h }
    if (scaled.type === 'text') scaled.size = Math.max(4, scaled.size * s)
    if (scaled.type !== 'text') scaled.radius *= s
    if (scaled.stroke) scaled.stroke = { ...scaled.stroke, width: scaled.stroke.width * s }
    return scaled as DesignLayer
  })
  return { ...doc, aspect, width, height, layers }
}

// ——— Colours and fills ———

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.replace(/./g, (c) => c + c) : clean.padEnd(6, '0').slice(0, 6)
  const n = Number.parseInt(full, 16)
  if (Number.isNaN(n)) return [0, 0, 0]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgba(color: string, alpha = 1): string {
  const [r, g, b] = hexToRgb(color)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

/** A colour that stands for the fill where only one fits (the inline text editor, swatches). */
export function fillSwatch(fill: DesignFill | null): string {
  if (!fill) return '#ffffff'
  return fill.kind === 'solid' ? fill.color : fill.stops[0].color
}

/** CSS for a fill, for swatches and buttons. */
export function fillCss(fill: DesignFill | null): string {
  if (!fill) return 'transparent'
  if (fill.kind === 'solid') return fill.color
  const [a, b] = fill.stops
  const stops = `${rgba(a.color, a.alpha)}, ${rgba(b.color, b.alpha)}`
  return fill.kind === 'linear' ? `linear-gradient(${fill.angle}deg, ${stops})` : `radial-gradient(circle, ${stops})`
}

/**
 * Gradient line for a box, CSS style: `angle` 0 runs bottom to top, 90 left to right,
 * and the line is long enough that both corners on its axis get the end colours.
 */
export function linearGradientPoints(w: number, h: number, angle: number) {
  const rad = (angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const half = Math.abs((w / 2) * dx) + Math.abs((h / 2) * dy)
  const cx = w / 2
  const cy = h / 2
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half }
}

function paintFor(
  ctx: CanvasRenderingContext2D,
  fill: DesignFill,
  w: number,
  h: number,
  ox = 0,
  oy = 0,
): string | CanvasGradient {
  if (fill.kind === 'solid') return fill.color
  const [a, b] = fill.stops
  let gradient: CanvasGradient
  if (fill.kind === 'linear') {
    const p = linearGradientPoints(w, h, fill.angle)
    gradient = ctx.createLinearGradient(ox + p.x0, oy + p.y0, ox + p.x1, oy + p.y1)
  } else {
    const r = Math.hypot(w, h) / 2
    gradient = ctx.createRadialGradient(ox + w / 2, oy + h / 2, 0, ox + w / 2, oy + h / 2, Math.max(1, r))
  }
  gradient.addColorStop(0, rgba(a.color, a.alpha))
  gradient.addColorStop(1, rgba(b.color, b.alpha))
  return gradient
}

export const GRADIENT_PRESETS: [string, string][] = [
  ['#ff7e5f', '#feb47b'],
  ['#f7971e', '#ff4d94'],
  ['#8338ec', '#3a86ff'],
  ['#2193b0', '#6dd5ed'],
  ['#00b09b', '#c8f560'],
  ['#ee9ca7', '#ffdde1'],
  ['#0f2027', '#2c5364'],
  ['#141e30', '#ff5a5f'],
]

export function gradientFill(pair: [string, string], kind: 'linear' | 'radial' = 'linear', angle = 135): DesignFill {
  const stops: [GradientStop, GradientStop] = [
    { color: pair[0], alpha: 1 },
    { color: pair[1], alpha: 1 },
  ]
  return kind === 'linear' ? { kind: 'linear', stops, angle } : { kind: 'radial', stops }
}

// ——— Text layout ———

export type Measure = (text: string) => number

export type TextLine = { text: string; width: number }

export function fontString(layer: Pick<TextLayer, 'font' | 'weight' | 'italic' | 'size'>, scale = 1): string {
  const family = layer.font.includes(',') ? layer.font : `"${layer.font}"`
  return `${layer.italic ? 'italic ' : ''}${Math.round(layer.weight)} ${layer.size * scale}px ${family}, system-ui, sans-serif`
}

export function displayText(layer: Pick<TextLayer, 'text' | 'uppercase'>): string {
  return layer.uppercase ? layer.text.toLocaleUpperCase() : layer.text
}

/** Width of a run with extra space between letters (none after the last). */
export function spacedWidth(measure: Measure, text: string, spacing: number): number {
  const chars = Array.from(text).length
  return measure(text) + (chars > 1 ? spacing * (chars - 1) : 0)
}

/**
 * Wraps text to a width: paragraphs on newlines, words on spaces, and a word longer than
 * the line on its letters. Empty paragraphs keep their line so blank lines survive.
 */
export function wrapText(text: string, maxWidth: number, measure: Measure, spacing = 0): TextLine[] {
  const width = (s: string) => spacedWidth(measure, s, spacing)
  const lines: TextLine[] = []
  const push = (s: string) => lines.push({ text: s, width: width(s) })
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/ +/)) {
      const candidate = line ? `${line} ${word}` : word
      if (width(candidate) <= maxWidth) {
        line = candidate
        continue
      }
      if (line) push(line)
      line = ''
      if (width(word) <= maxWidth) {
        line = word
        continue
      }
      // A single word wider than the box breaks on its letters.
      for (const ch of Array.from(word)) {
        if (line && width(line + ch) > maxWidth) {
          push(line)
          line = ch
        } else line += ch
      }
    }
    push(line)
  }
  return lines
}

export type TextLayout = { lines: TextLine[]; lineHeight: number; height: number }

let measureCtx: CanvasRenderingContext2D | null = null

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx
  if (typeof document === 'undefined') return null
  measureCtx = document.createElement('canvas').getContext('2d')
  return measureCtx
}

let layoutCache = new WeakMap<TextLayer, TextLayout>()

/** Forget measured text, after a font finishes loading and widths change. */
export function resetTextLayoutCache(): void {
  layoutCache = new WeakMap()
}

/** Lines and height of a text layer at document scale. Layers are immutable, so each is measured once. */
export function layoutText(layer: TextLayer): TextLayout {
  const cached = layoutCache.get(layer)
  if (cached) return cached
  const layout = measureTextLayout(layer, getMeasureContext())
  layoutCache.set(layer, layout)
  return layout
}

export function measureTextLayout(layer: TextLayer, ctx: CanvasRenderingContext2D | null): TextLayout {
  const lineHeight = layer.size * layer.lineHeight
  const text = displayText(layer)
  if (!ctx) {
    const lines = text.split('\n').map((t) => ({ text: t, width: t.length * layer.size * 0.55 }))
    return { lines, lineHeight, height: Math.max(1, lines.length) * lineHeight }
  }
  ctx.save()
  ctx.font = fontString(layer)
  const spacing = layer.letterSpacing * layer.size
  const lines = wrapText(text, Math.max(1, layer.w), (s) => ctx.measureText(s).width, spacing)
  ctx.restore()
  return { lines, lineHeight, height: Math.max(1, lines.length) * lineHeight }
}

/** The box a layer occupies, with text height resolved. */
export function layerBox(layer: DesignLayer): { x: number; y: number; w: number; h: number } {
  if (layer.type !== 'text') return { x: layer.x, y: layer.y, w: layer.w, h: layer.h }
  return { x: layer.x, y: layer.y, w: layer.w, h: layoutText(layer).height }
}

// ——— Geometry ———

export function rotatePoint(x: number, y: number, cx: number, cy: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = x - cx
  const dy = y - cy
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
}

/** True when a document point falls inside the layer's rotated box (with some slack, in doc px). */
export function hitLayer(layer: DesignLayer, px: number, py: number, slack = 0): boolean {
  const box = layerBox(layer)
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const local = rotatePoint(px, py, cx, cy, -layer.rotation)
  // Thin lines get a fatter target so they can still be picked.
  const padY = layer.type === 'shape' && layer.shape === 'line' ? Math.max(slack, 12) : slack
  return (
    local.x >= box.x - slack &&
    local.x <= box.x + box.w + slack &&
    local.y >= box.y - padY &&
    local.y <= box.y + box.h + padY
  )
}

/** Top-most visible layer under a point. */
export function hitTest(doc: DesignDoc, px: number, py: number, slack = 0): DesignLayer | null {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i]!
    if (!layer.hidden && hitLayer(layer, px, py, slack)) return layer
  }
  return null
}

export type SnapGuide = { axis: 'x' | 'y'; at: number }

/**
 * Snaps a moving box to the page centre and edges. Returns the corrected top-left
 * and the guides to show while it holds.
 */
export function snapMove(
  box: { x: number; y: number; w: number; h: number },
  page: { width: number; height: number },
  threshold: number,
): { x: number; y: number; guides: SnapGuide[] } {
  const guides: SnapGuide[] = []
  let { x, y } = box
  const xTargets = [
    { at: page.width / 2, offset: box.w / 2 },
    { at: 0, offset: 0 },
    { at: page.width, offset: box.w },
  ]
  for (const t of xTargets) {
    if (Math.abs(x + t.offset - t.at) <= threshold) {
      x = t.at - t.offset
      guides.push({ axis: 'x', at: t.at })
      break
    }
  }
  const yTargets = [
    { at: page.height / 2, offset: box.h / 2 },
    { at: 0, offset: 0 },
    { at: page.height, offset: box.h },
  ]
  for (const t of yTargets) {
    if (Math.abs(y + t.offset - t.at) <= threshold) {
      y = t.at - t.offset
      guides.push({ axis: 'y', at: t.at })
      break
    }
  }
  return { x, y, guides }
}

// ——— Layers ———

export const DEFAULT_SHADOW: DesignShadow = { color: '#000000', alpha: 0.45, blur: 18, x: 0, y: 6 }

export function textLayer(doc: DesignDoc, patch: Partial<TextLayer> = {}): TextLayer {
  const w = patch.w ?? Math.round(doc.width * 0.8)
  const layer: TextLayer = {
    id: uid(),
    type: 'text',
    x: 0,
    y: 0,
    w,
    h: 0,
    rotation: 0,
    opacity: 1,
    shadow: null,
    text: 'Your text',
    font: 'Inter',
    weight: 400,
    italic: false,
    size: 48,
    lineHeight: 1.2,
    letterSpacing: 0,
    align: 'center',
    uppercase: false,
    fill: { kind: 'solid', color: '#ffffff' },
    stroke: null,
    highlight: null,
    ...patch,
  }
  // Centre on the page unless placed.
  if (patch.x === undefined) layer.x = (doc.width - layer.w) / 2
  if (patch.y === undefined) layer.y = (doc.height - layoutText(layer).height) / 2
  return layer
}

export function shapeLayer(doc: DesignDoc, shape: ShapeKind, patch: Partial<ShapeLayer> = {}): ShapeLayer {
  const side = Math.round(Math.min(doc.width, doc.height) * 0.4)
  const w = patch.w ?? (shape === 'line' ? Math.round(doc.width * 0.5) : side)
  const h = patch.h ?? (shape === 'line' ? Math.max(4, Math.round(doc.width * 0.008)) : side)
  return {
    id: uid(),
    type: 'shape',
    shape,
    x: (doc.width - w) / 2,
    y: (doc.height - h) / 2,
    w,
    h,
    rotation: 0,
    opacity: 1,
    shadow: null,
    fill: { kind: 'solid', color: '#c8f560' },
    stroke: null,
    radius: shape === 'rounded' ? Math.round(side * 0.12) : 0,
    ...patch,
  }
}

export function imageLayer(doc: DesignDoc, photoId: string, ratio: number): ImageLayer {
  const long = Math.min(doc.width, doc.height) * 0.5
  const w = ratio >= 1 ? long : long * ratio
  const h = ratio >= 1 ? long / ratio : long
  return {
    id: uid(),
    type: 'image',
    photoId,
    x: (doc.width - w) / 2,
    y: (doc.height - h) / 2,
    w,
    h,
    rotation: 0,
    opacity: 1,
    shadow: null,
    radius: 0,
    stroke: null,
  }
}

export function duplicateLayer(layer: DesignLayer, offset: number): DesignLayer {
  return { ...structuredCloneLayer(layer), id: uid(), x: layer.x + offset, y: layer.y + offset }
}

function structuredCloneLayer<T extends DesignLayer>(layer: T): T {
  return JSON.parse(JSON.stringify(layer)) as T
}

export function updateLayer(doc: DesignDoc, id: string, patch: Partial<DesignLayer>): DesignDoc {
  return {
    ...doc,
    layers: doc.layers.map((layer) => (layer.id === id ? ({ ...layer, ...patch } as DesignLayer) : layer)),
  }
}

export function removeLayer(doc: DesignDoc, id: string): DesignDoc {
  return { ...doc, layers: doc.layers.filter((layer) => layer.id !== id) }
}

export type Arrange = 'forward' | 'backward' | 'front' | 'back'

export function arrangeLayer(doc: DesignDoc, id: string, how: Arrange): DesignDoc {
  const index = doc.layers.findIndex((layer) => layer.id === id)
  if (index < 0) return doc
  const layers = [...doc.layers]
  const [layer] = layers.splice(index, 1)
  const target =
    how === 'front'
      ? layers.length
      : how === 'back'
        ? 0
        : how === 'forward'
          ? Math.min(layers.length, index + 1)
          : Math.max(0, index - 1)
  layers.splice(target, 0, layer!)
  return { ...doc, layers }
}

export type AlignOnPage = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

/** Moves a layer to a page edge or centre, by its rotated bounds. */
export function alignOnPage(doc: DesignDoc, id: string, how: AlignOnPage): DesignDoc {
  const layer = doc.layers.find((l) => l.id === id)
  if (!layer) return doc
  const box = layerBox(layer)
  const rad = (layer.rotation * Math.PI) / 180
  const bw = Math.abs(box.w * Math.cos(rad)) + Math.abs(box.h * Math.sin(rad))
  const bh = Math.abs(box.w * Math.sin(rad)) + Math.abs(box.h * Math.cos(rad))
  let cx = box.x + box.w / 2
  let cy = box.y + box.h / 2
  if (how === 'left') cx = bw / 2
  if (how === 'center') cx = doc.width / 2
  if (how === 'right') cx = doc.width - bw / 2
  if (how === 'top') cy = bh / 2
  if (how === 'middle') cy = doc.height / 2
  if (how === 'bottom') cy = doc.height - bh / 2
  return updateLayer(doc, id, { x: cx - box.w / 2, y: cy - box.h / 2 })
}

// ——— Painting ———

export type DesignImage = { image: CanvasImageSource; width: number; height: number }
export type DesignImages = (photoId: string) => DesignImage | null

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function shapePath(ctx: CanvasRenderingContext2D, layer: ShapeLayer) {
  const { w, h } = layer
  switch (layer.shape) {
    case 'rect':
    case 'rounded':
      roundedRectPath(ctx, 0, 0, w, h, layer.radius)
      return
    case 'line':
      roundedRectPath(ctx, 0, 0, w, h, h / 2)
      return
    case 'ellipse':
      ctx.beginPath()
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      return
    case 'triangle':
      ctx.beginPath()
      ctx.moveTo(w / 2, 0)
      ctx.lineTo(w, h)
      ctx.lineTo(0, h)
      ctx.closePath()
      return
    case 'star': {
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5
        const r = i % 2 === 0 ? 1 : 0.42
        const px = w / 2 + Math.cos(angle) * (w / 2) * r
        const py = h / 2 + Math.sin(angle) * (h / 2) * r * 1.05 + h * 0.025
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      return
    }
    case 'heart': {
      ctx.beginPath()
      ctx.moveTo(w / 2, h * 0.3)
      ctx.bezierCurveTo(w / 2, h * 0.05, w * 0.05, 0, w * 0.02, h * 0.32)
      ctx.bezierCurveTo(0, h * 0.6, w * 0.35, h * 0.78, w / 2, h)
      ctx.bezierCurveTo(w * 0.65, h * 0.78, w, h * 0.6, w * 0.98, h * 0.32)
      ctx.bezierCurveTo(w * 0.95, 0, w / 2, h * 0.05, w / 2, h * 0.3)
      ctx.closePath()
      return
    }
  }
}

function applyShadow(ctx: CanvasRenderingContext2D, shadow: DesignShadow | null, scale: number) {
  if (!shadow) {
    ctx.shadowColor = 'transparent'
    return
  }
  ctx.shadowColor = rgba(shadow.color, shadow.alpha)
  ctx.shadowBlur = shadow.blur * scale
  // Shadow offsets ignore the transform, so the page scale is applied by hand.
  ctx.shadowOffsetX = shadow.x * scale
  ctx.shadowOffsetY = shadow.y * scale
}

function clearShadow(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0
}

/** Draws a run with letter spacing, keeping each pair's kerning. */
function drawSpaced(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  mode: 'fill' | 'stroke',
) {
  if (!spacing) {
    if (mode === 'fill') ctx.fillText(text, x, y)
    else ctx.strokeText(text, x, y)
    return
  }
  const chars = Array.from(text)
  let prefix = ''
  for (const ch of chars) {
    const offset = ctx.measureText(prefix).width + spacing * Array.from(prefix).length
    if (mode === 'fill') ctx.fillText(ch, x + offset, y)
    else ctx.strokeText(ch, x + offset, y)
    prefix += ch
  }
}

function paintText(ctx: CanvasRenderingContext2D, layer: TextLayer, scale: number) {
  const layout = layoutText(layer)
  const spacing = layer.letterSpacing * layer.size
  const h = layout.height
  ctx.font = fontString(layer)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const lineX = (line: TextLine) =>
    layer.align === 'left' ? 0 : layer.align === 'right' ? layer.w - line.width : (layer.w - line.width) / 2
  const lineY = (i: number) => i * layout.lineHeight + layout.lineHeight / 2

  let shadowPending = layer.shadow
  const takeShadow = () => {
    applyShadow(ctx, shadowPending, scale)
    shadowPending = null
  }

  if (layer.highlight) {
    const hl = layer.highlight
    const pad = hl.padding * layer.size
    takeShadow()
    ctx.fillStyle = rgba(hl.color, hl.alpha)
    layout.lines.forEach((line, i) => {
      if (!line.text.trim()) return
      const top = i * layout.lineHeight
      roundedRectPath(
        ctx,
        lineX(line) - pad,
        top + (layout.lineHeight - layer.size * 1.15) / 2 - pad * 0.35,
        line.width + pad * 2,
        layer.size * 1.15 + pad * 0.7,
        hl.radius * layer.size,
      )
      ctx.fill()
    })
    clearShadow(ctx)
  }

  if (layer.stroke && layer.stroke.width > 0) {
    takeShadow()
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
    ctx.lineWidth = layer.stroke.width * (layer.fill ? 2 : 1)
    ctx.strokeStyle = layer.stroke.color
    layout.lines.forEach((line, i) => drawSpaced(ctx, line.text, lineX(line), lineY(i), spacing, 'stroke'))
    clearShadow(ctx)
  }

  if (layer.fill) {
    takeShadow()
    ctx.fillStyle = paintFor(ctx, layer.fill, layer.w, h)
    layout.lines.forEach((line, i) => drawSpaced(ctx, line.text, lineX(line), lineY(i), spacing, 'fill'))
    clearShadow(ctx)
  }
}

function paintShape(ctx: CanvasRenderingContext2D, layer: ShapeLayer, scale: number) {
  shapePath(ctx, layer)
  let shadowPending = layer.shadow
  if (layer.fill) {
    applyShadow(ctx, shadowPending, scale)
    shadowPending = null
    ctx.fillStyle = paintFor(ctx, layer.fill, layer.w, layer.h)
    ctx.fill()
    clearShadow(ctx)
  }
  if (layer.stroke && layer.stroke.width > 0) {
    applyShadow(ctx, shadowPending, scale)
    ctx.lineJoin = 'round'
    ctx.lineWidth = layer.stroke.width
    ctx.strokeStyle = layer.stroke.color
    ctx.stroke()
    clearShadow(ctx)
  }
}

function paintImage(ctx: CanvasRenderingContext2D, layer: ImageLayer, images: DesignImages, scale: number) {
  const img = images(layer.photoId)
  if (!img) {
    ctx.fillStyle = 'rgba(128, 128, 128, 0.35)'
    roundedRectPath(ctx, 0, 0, layer.w, layer.h, layer.radius)
    ctx.fill()
    return
  }
  // Cover the box: the image keeps its proportions even if the box was stretched.
  const s = Math.max(layer.w / img.width, layer.h / img.height)
  const dw = img.width * s
  const dh = img.height * s
  if (layer.shadow) {
    applyShadow(ctx, layer.shadow, scale)
    ctx.fillStyle = '#000'
    roundedRectPath(ctx, 0, 0, layer.w, layer.h, layer.radius)
    ctx.fill()
    clearShadow(ctx)
  }
  ctx.save()
  roundedRectPath(ctx, 0, 0, layer.w, layer.h, layer.radius)
  ctx.clip()
  ctx.drawImage(img.image, (layer.w - dw) / 2, (layer.h - dh) / 2, dw, dh)
  ctx.restore()
  if (layer.stroke && layer.stroke.width > 0) {
    roundedRectPath(ctx, 0, 0, layer.w, layer.h, layer.radius)
    ctx.lineWidth = layer.stroke.width
    ctx.strokeStyle = layer.stroke.color
    ctx.stroke()
  }
}

export function paintBackground(
  ctx: CanvasRenderingContext2D,
  doc: DesignDoc,
  images: DesignImages,
  opts: { transparent?: boolean } = {},
) {
  const { width, height, background } = doc
  if (!opts.transparent) {
    ctx.fillStyle = paintFor(ctx, background.fill, width, height)
    ctx.fillRect(0, 0, width, height)
  }
  const img = background.photoId ? images(background.photoId) : null
  if (!img) return
  const s =
    background.fit === 'cover'
      ? Math.max(width / img.width, height / img.height)
      : Math.min(width / img.width, height / img.height)
  const dw = img.width * s
  const dh = img.height * s
  ctx.drawImage(img.image, (width - dw) / 2, (height - dh) / 2, dw, dh)
}

export type PaintOptions = {
  /** Output px per document px. */
  scale: number
  images: DesignImages
  /** Layer being typed into on screen: the text editor draws it instead. */
  skipLayerId?: string | null
  /** Leaves the page fill out (PNG with transparency). */
  transparent?: boolean
}

/** Paints the whole design into a context sized `doc.width * scale` × `doc.height * scale`. */
export function paintDesign(ctx: CanvasRenderingContext2D, doc: DesignDoc, opts: PaintOptions) {
  const { scale, images } = opts
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  paintBackground(ctx, doc, images, { transparent: opts.transparent && !doc.background.photoId })
  for (const layer of doc.layers) {
    if (layer.hidden || layer.id === opts.skipLayerId || layer.opacity <= 0) continue
    const box = layerBox(layer)
    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity))
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2)
    if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180)
    ctx.translate(-box.w / 2, -box.h / 2)
    // Canvas shadow offsets ignore the transform, so shadows keep falling the same way on rotated layers.
    if (layer.type === 'text') paintText(ctx, layer, scale)
    else if (layer.type === 'shape') paintShape(ctx, layer, scale)
    else paintImage(ctx, layer, images, scale)
    ctx.restore()
  }
  ctx.restore()
}

// ——— Persistence ———

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)
const color = (v: unknown, fallback: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback)

function sanitizeStop(raw: unknown, fallback: GradientStop): GradientStop {
  const s = (raw ?? {}) as Partial<GradientStop>
  return { color: color(s.color, fallback.color), alpha: Math.max(0, Math.min(1, num(s.alpha, fallback.alpha))) }
}

export function sanitizeFill(raw: unknown, fallback: DesignFill | null): DesignFill | null {
  if (raw === null) return null
  if (!raw || typeof raw !== 'object') return fallback
  const f = raw as Record<string, unknown>
  if (f.kind === 'solid') return { kind: 'solid', color: color(f.color, '#ffffff') }
  if (f.kind === 'linear' || f.kind === 'radial') {
    const stops = Array.isArray(f.stops) ? f.stops : []
    const pair: [GradientStop, GradientStop] = [
      sanitizeStop(stops[0], { color: '#ffffff', alpha: 1 }),
      sanitizeStop(stops[1], { color: '#000000', alpha: 1 }),
    ]
    return f.kind === 'linear'
      ? { kind: 'linear', stops: pair, angle: num(f.angle, 90) }
      : { kind: 'radial', stops: pair }
  }
  return fallback
}

function sanitizeShadow(raw: unknown): DesignShadow | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<DesignShadow>
  return {
    color: color(s.color, '#000000'),
    alpha: num(s.alpha, DEFAULT_SHADOW.alpha),
    blur: num(s.blur, DEFAULT_SHADOW.blur),
    x: num(s.x, 0),
    y: num(s.y, DEFAULT_SHADOW.y),
  }
}

function sanitizeStroke(raw: unknown): DesignStroke | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<DesignStroke>
  return { color: color(s.color, '#000000'), width: Math.max(0, num(s.width, 2)) }
}

function sanitizeLayer(raw: unknown): DesignLayer | null {
  if (!raw || typeof raw !== 'object') return null
  const l = raw as Record<string, unknown>
  const base = {
    id: str(l.id, uid()),
    x: num(l.x, 0),
    y: num(l.y, 0),
    w: Math.max(1, num(l.w, 100)),
    h: Math.max(0, num(l.h, 100)),
    rotation: num(l.rotation, 0),
    opacity: Math.max(0, Math.min(1, num(l.opacity, 1))),
    shadow: sanitizeShadow(l.shadow),
    hidden: l.hidden === true ? true : undefined,
  }
  if (l.type === 'text') {
    const hl = l.highlight as Partial<TextHighlight> | null | undefined
    return {
      ...base,
      type: 'text',
      text: str(l.text, ''),
      font: str(l.font, 'Inter'),
      weight: Math.max(100, Math.min(950, num(l.weight, 400))),
      italic: l.italic === true,
      size: Math.max(2, num(l.size, 48)),
      lineHeight: Math.max(0.5, Math.min(4, num(l.lineHeight, 1.2))),
      letterSpacing: Math.max(-0.5, Math.min(2, num(l.letterSpacing, 0))),
      align: l.align === 'left' || l.align === 'right' ? l.align : 'center',
      uppercase: l.uppercase === true,
      fill: sanitizeFill(l.fill, { kind: 'solid', color: '#ffffff' }),
      stroke: sanitizeStroke(l.stroke),
      highlight:
        hl && typeof hl === 'object'
          ? {
              color: color(hl.color, '#000000'),
              alpha: Math.max(0, Math.min(1, num(hl.alpha, 1))),
              padding: Math.max(0, num(hl.padding, 0.3)),
              radius: Math.max(0, num(hl.radius, 0.2)),
            }
          : null,
    }
  }
  if (l.type === 'shape') {
    const shape = (SHAPE_KINDS as readonly string[]).includes(l.shape as string) ? (l.shape as ShapeKind) : 'rect'
    return {
      ...base,
      type: 'shape',
      shape,
      fill: sanitizeFill(l.fill, { kind: 'solid', color: '#c8f560' }),
      stroke: sanitizeStroke(l.stroke),
      radius: Math.max(0, num(l.radius, 0)),
    }
  }
  if (l.type === 'image' && typeof l.photoId === 'string') {
    return { ...base, type: 'image', photoId: l.photoId, radius: Math.max(0, num(l.radius, 0)), stroke: sanitizeStroke(l.stroke) }
  }
  return null
}

/** A stored design, checked field by field; null when it is not one. */
export function sanitizeDesignDoc(raw: unknown): DesignDoc | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  if (d.version !== 1) return null
  const aspect = (DESIGN_ASPECT_IDS as readonly string[]).includes(d.aspect as string)
    ? (d.aspect as DesignAspectId)
    : '4:5'
  const fallback = aspectSize(aspect)
  const bg = (d.background ?? {}) as Record<string, unknown>
  const layers = Array.isArray(d.layers) ? d.layers.map(sanitizeLayer).filter((l): l is DesignLayer => !!l) : []
  return {
    version: 1,
    aspect,
    width: Math.max(16, Math.min(8192, num(d.width, fallback.width))),
    height: Math.max(16, Math.min(8192, num(d.height, fallback.height))),
    background: {
      photoId: typeof bg.photoId === 'string' ? bg.photoId : null,
      fit: bg.fit === 'contain' ? 'contain' : 'cover',
      fill: sanitizeFill(bg.fill, { kind: 'solid', color: '#f3ede2' }) ?? { kind: 'solid', color: '#f3ede2' },
    },
    layers: layers.slice(0, 200),
  }
}

const STORAGE_KEY = 'lightframes:design'

export function loadDesignDoc(): DesignDoc | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? sanitizeDesignDoc(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveDesignDoc(doc: DesignDoc | null): void {
  try {
    if (doc) localStorage.setItem(STORAGE_KEY, JSON.stringify(doc))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage full or blocked: the design lives until the tab closes.
  }
}

/** Photo ids a design draws, for loading previews and exports. */
export function designPhotoIds(doc: DesignDoc): string[] {
  const ids = new Set<string>()
  if (doc.background.photoId) ids.add(doc.background.photoId)
  for (const layer of doc.layers) if (layer.type === 'image') ids.add(layer.photoId)
  return [...ids]
}
