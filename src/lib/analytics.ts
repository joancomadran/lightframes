import { track } from '@vercel/analytics'
import { currentVisitType, type VisitType } from './returningVisit'

/**
 * Cookieless Vercel Web Analytics custom events.
 * Props are short, low-cardinality strings. Never file names, image bytes,
 * EXIF, sizes, or any user or session identifier.
 * Every send is wrapped so analytics cannot throw or block the editor.
 */

export const EDITOR_TOOLS = [
  'adjustments',
  'color',
  'effects',
  'tone_curve',
  'crop',
  'rotate',
  'lens',
  'transform',
  'upright',
  'heal',
  'remove_objects',
  'liquify',
  'local',
  'subject_mask',
  'background',
  'lens_blur',
  'presets',
  'copy_edits',
  'paste_edits',
  'batch_apply',
  'xmp_import',
  'lut_import',
  'compare',
  'collage',
  'carousel',
  'panorama',
  'parallax',
  'design',
  'upscale',
  'denoise',
  'histogram',
  'drop_open',
] as const

export type EditorTool = (typeof EDITOR_TOOLS)[number]

/** On-device model runs. `cutout` is the shared subject model (background and subject masks). */
export type AiFeature = 'remove_objects' | 'cutout' | 'upscale' | 'lens_blur' | 'denoise'

/**
 * `runtime`: the AI engine failed while running a loaded model (ORT run errors, WASM traps).
 * `image`: the photo could not be read into the model's input (no 2D context, getImageData refused).
 */
export type AiFailReason = 'model_load' | 'out_of_memory' | 'runtime' | 'image' | 'unknown'

export type PhotoLoadFailReason = 'unsupported' | 'decode_error' | 'too_large' | 'unknown'

export type ExportFailReason =
  | 'encode'
  | 'out_of_memory'
  | 'unknown'
  | 'canvas_too_large'
  | 'to_blob_null'
  | 'worker_error'
  | 'metadata'
  | 'decode_error'

const EXPORT_FAIL_REASONS = new Set<ExportFailReason>([
  'encode',
  'out_of_memory',
  'unknown',
  'canvas_too_large',
  'to_blob_null',
  'worker_error',
  'metadata',
  'decode_error',
])

export type BatchSizeBucket = '1' | '2-5' | '6-20' | '21+'

export type PresetImportTool = 'xmp_import' | 'lut_import' | 'presets'

type AnalyticsProps = Record<string, string>
type AnalyticsTransport = (name: string, props?: AnalyticsProps) => void

const ADJUSTMENT_KEYS = new Set([
  'exposure',
  'contrast',
  'highlights',
  'shadows',
  'whites',
  'blacks',
  'temperature',
  'tint',
  'vibrance',
  'saturation',
  'texture',
  'clarity',
  'dehaze',
])

const EFFECT_KEYS = new Set([
  'vignette',
  'vignetteMidpoint',
  'grain',
  'grainSize',
  'sharpening',
  'noiseReduction',
  'colorNoiseReduction',
])

const toolsUsed = new Set<string>()
/** Install events fire once per page load. */
const onceEvents = new Set<string>()

function visitProp(): { visit_type: VisitType } {
  try {
    return { visit_type: currentVisitType() }
  } catch {
    return { visit_type: 'new' }
  }
}

function defaultTransport(name: string, props?: AnalyticsProps): void {
  if (props && Object.keys(props).length > 0) track(name, props)
  else track(name)
}

let transport: AnalyticsTransport = defaultTransport

function emit(name: string, props?: AnalyticsProps): void {
  try {
    transport(name, props)
  } catch {
    // Analytics must never throw or block the UI.
  }
}

function errorText(error: unknown): string {
  try {
    if (error instanceof Error) return error.message.toLowerCase()
    if (typeof error === 'string') return error.toLowerCase()
  } catch {
    // A hostile error object must not escape classification.
  }
  return ''
}

function errorName(error: unknown): string {
  try {
    if (typeof error === 'object' && error && 'name' in error) {
      const name = (error as { name?: unknown }).name
      if (typeof name === 'string') return name.toLowerCase()
    }
  } catch {
    // A hostile error object must not escape classification.
  }
  return ''
}

function isMemoryError(message: string): boolean {
  return /out of memory|allocation failed|invalid array length|invalid typed array length|array buffer|oom\b/.test(message)
}

/** Lowercased extension only (`CR2` → `cr2`). Anything else is `unknown`. */
export function fileExtension(fileName: string): string {
  try {
    const base = fileName.split(/[/\\]/).pop() ?? ''
    const dot = base.lastIndexOf('.')
    if (dot <= 0 || dot === base.length - 1) return 'unknown'
    const ext = base.slice(dot + 1).toLowerCase()
    return /^[a-z0-9]{1,8}$/.test(ext) ? ext : 'unknown'
  } catch {
    return 'unknown'
  }
}

export function batchSizeBucket(count: number): BatchSizeBucket {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
  if (n <= 1) return '1'
  if (n <= 5) return '2-5'
  if (n <= 20) return '6-20'
  return '21+'
}

export function coarseAiReason(error: unknown): AiFailReason {
  const message = `${errorName(error)} ${errorText(error)}`
  if (isMemoryError(message)) return 'out_of_memory'
  // Loading first: a failed WASM fetch reads "no available backend ... RuntimeError: Aborted(...)".
  if (
    /model download|download failed|download interrupted|download is corrupted|corrupted|no available backend|failed to fetch|networkerror|create a session|can't create/.test(
      message,
    )
  ) {
    return 'model_load'
  }
  if (/could not read the photo|getimagedata|tainted|insecure|securityerror/.test(message)) return 'image'
  // ORT reports a failed run as "failed to call OrtRun(). ERROR_CODE: …"; WASM traps as RuntimeError.
  if (/ortrun|error_code|runtimeerror|out of bounds|unreachable|aborted\(/.test(message)) return 'runtime'
  if (/worker crashed|onnx|webgpu|wasm/.test(message)) return 'model_load'
  return 'unknown'
}

export function coarsePhotoLoadReason(error: unknown): PhotoLoadFailReason {
  const message = errorText(error)
  const name = errorName(error)
  const text = `${name} ${message}`
  // Browsers often reject img.decode() with an empty message and a DOMException name
  // (EncodingError, InvalidStateError "broken"). LibRaw and WASM surface "out of bounds"
  // or "worker sent an error" for a file they cannot read.
  if (
    name === 'quotaexceedederror' ||
    name === 'rangeerror' ||
    isMemoryError(message) ||
    /quota|too large/.test(text)
  ) {
    return 'too_large'
  }
  if (/unsupported|not supported|notsupported|unknown format|invalid file type/.test(text)) {
    return 'unsupported'
  }
  if (
    /decode|encodingerror|invalidstate|broken|notreadable|dataerror|libraw|could not open|could not read|failed to encode|invalid image|not a valid|corrupt|heif|worker sent an error|runtimeerror|out of bounds|unreachable/.test(
      text,
    )
  ) {
    return 'decode_error'
  }
  return 'unknown'
}

function taggedExportReason(error: unknown): ExportFailReason | null {
  try {
    if (typeof error === 'object' && error && 'reason' in error) {
      const reason = (error as { reason?: unknown }).reason
      if (typeof reason === 'string' && EXPORT_FAIL_REASONS.has(reason as ExportFailReason)) {
        return reason as ExportFailReason
      }
    }
  } catch {
    // A hostile error object must not escape classification.
  }
  return null
}

export function coarseExportReason(error: unknown): ExportFailReason {
  const tagged = taggedExportReason(error)
  if (tagged) return tagged
  const message = errorText(error)
  const name = errorName(error)
  const text = `${name} ${message}`
  if (isMemoryError(text) || name === 'quotaexceedederror' || /quota/.test(text)) return 'out_of_memory'
  if (
    /canvas too large|canvas_too_large|exceeds the maximum|offscreencanvas is zero|canvas area/.test(text)
  ) {
    return 'canvas_too_large'
  }
  if (/failed to encode|encoding failed|encoding of the source image|toblob|to_blob_null|empty canvas/.test(text)) {
    return 'to_blob_null'
  }
  if (/worker crashed|workers unavailable|worker_error|ai worker/.test(text)) return 'worker_error'
  if (/\bexif\b|metadata|embedexif/.test(text)) return 'metadata'
  if (
    /could not decode|cannot be decoded|encodingerror|decode_error|could not read the photo|could not read image|broken/.test(
      text,
    )
  ) {
    return 'decode_error'
  }
  if (name === 'indexsizeerror' || /imagedata|canvas|blob|encode|zip|prepare image|could not create export/.test(text)) {
    return 'encode'
  }
  if (name === 'rangeerror') return 'out_of_memory'
  return 'unknown'
}

/** Which tool an edit patch actually changed. Empty lists (a clear) report nothing. */
export function toolsForEditPatch(patch: Record<string, unknown>): EditorTool[] {
  const tools = new Set<EditorTool>()
  for (const key of Object.keys(patch)) {
    if (ADJUSTMENT_KEYS.has(key)) tools.add('adjustments')
    else if (EFFECT_KEYS.has(key)) tools.add('effects')
    else if (key === 'hsl' || key === 'colorGrading') tools.add('color')
    else if (key === 'toneCurve') tools.add('tone_curve')
    else if (key === 'crop') {
      // A quarter-turn refits the crop in the same patch. That is rotation, not a crop.
      if (!Object.prototype.hasOwnProperty.call(patch, 'rotate')) tools.add('crop')
    } else if (key === 'rotate') tools.add('rotate')
    else if (key === 'liquify') tools.add('liquify')
    else if (key === 'lens' && patch.lens) tools.add('lens')
    else if (key === 'transform' && patch.transform) tools.add('transform')
    else if (key === 'background') tools.add('background')
    else if (key === 'lensBlur' && patch.lensBlur) tools.add('lens_blur')
    else if (key === 'localAdjustments') addMaskTools(tools, patch.localAdjustments)
    else if (key === 'heal') addHealTools(tools, patch.heal)
  }
  return [...tools]
}

function addMaskTools(tools: Set<EditorTool>, value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) return
  let subject = false
  let other = false
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    if ((item as { type?: string }).type === 'subject') subject = true
    else other = true
  }
  if (subject) tools.add('subject_mask')
  if (other) tools.add('local')
}

function addHealTools(tools: Set<EditorTool>, value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) return
  let remove = false
  let heal = false
  for (const spot of value) {
    if (!spot || typeof spot !== 'object') continue
    if ((spot as { mode?: string }).mode === 'remove') remove = true
    else heal = true
  }
  if (remove) tools.add('remove_objects')
  if (heal) tools.add('heal')
}

/** Same signals as the XMP / CUBE importers, kept local so this module stays free of editor imports. */
function looksLikeXmp(text: string): boolean {
  const head = text.slice(0, 2048)
  return /<x:xmpmeta\b/i.test(head) || /xmlns:crs=/i.test(head) || /<(?:crs|lr):[A-Za-z]/i.test(head)
}

function looksLikeCube(text: string): boolean {
  return /LUT_3D_SIZE\s+\d+/i.test(text.slice(0, 8192))
}

/** XMP and .cube imports are their own tools; JSON backups count as presets. */
export function presetImportTool(fileName: string, text: string): PresetImportTool {
  const ext = fileExtension(fileName)
  if (ext === 'xmp' || looksLikeXmp(text)) return 'xmp_import'
  if (ext === 'cube' || looksLikeCube(text)) return 'lut_import'
  return 'presets'
}

export function trackEditorOpened(): void {
  emit('editor_opened', visitProp())
}

export function trackPhotoLoaded(fileType: 'raw' | 'jpeg' | 'png' | 'webp' | 'heic' | 'other'): void {
  emit('photo_loaded', { file_type: fileType, ...visitProp() })
}

export function trackPhotoLoadFailed(fileName: string, reason: PhotoLoadFailReason, count = 1): void {
  const file_type = fileExtension(fileName)
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1
  // One event per extension and reason. `count` keeps a large batch from becoming a flood of copies.
  emit(
    'photo_load_failed',
    safeCount > 1 ? { file_type, reason, count: String(Math.min(safeCount, 9999)) } : { file_type, reason },
  )
}

/** `metadata` is the export's metadata setting (noLocation / all / none), never the metadata itself. */
export function trackExportCompleted(count: number, format: string, metadata?: string): void {
  emit('export_completed', {
    count: String(count),
    format,
    batch_size: batchSizeBucket(count),
    ...(metadata ? { metadata } : {}),
    ...visitProp(),
  })
}

function countProp(count: number): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
  return String(n)
}

/** A finished collage download. Counts are slide images and distinct photos. Format is the encoded type. */
export function trackCollageExported(slides: number, photos: number, format: string): void {
  emit('collage_export', { slides: countProp(slides), photos: countProp(photos), format, ...visitProp() })
}

/** A finished carousel download. Counts are slide images and distinct photos. Format is the encoded type. */
export function trackCarouselExported(slides: number, photos: number, format: string): void {
  emit('carousel_export', { slides: countProp(slides), photos: countProp(photos), format, ...visitProp() })
}

/** A saved session, saved presets, or both came back on load. No identifiers. */
export function trackSessionRestored(props: { photos: string; presets: 'yes' | 'no' }): void {
  emit('session_restored', props)
}

function emitOnce(name: string, props?: AnalyticsProps, dedupeKey = name): void {
  if (onceEvents.has(dedupeKey)) return
  onceEvents.add(dedupeKey)
  emit(name, props)
}

/** The post-export card. The header install button leaves this unset. */
export type InstallPromptSource = 'post_export'

function installEventProps(source?: InstallPromptSource): AnalyticsProps | undefined {
  if (!source) return undefined
  return { source, ...visitProp() }
}

function installDedupe(name: string, source?: InstallPromptSource): string {
  return source ? `${name}:${source}` : name
}

export function trackInstallPromptShown(source?: InstallPromptSource): void {
  emitOnce('install_prompt_shown', installEventProps(source), installDedupe('install_prompt_shown', source))
}

export function trackInstallPromptAccepted(source?: InstallPromptSource): void {
  emitOnce('install_prompt_accepted', installEventProps(source), installDedupe('install_prompt_accepted', source))
}

export function trackInstallPromptDismissed(source?: InstallPromptSource): void {
  emitOnce('install_prompt_dismissed', installEventProps(source), installDedupe('install_prompt_dismissed', source))
}

export function trackAppInstalled(): void {
  emitOnce('app_installed')
}

export function trackLaunchedStandalone(): void {
  emitOnce('launched_standalone')
}

/** Days from the first editor visit to a later calendar day. No identifiers. */
export type DaysSinceFirst = '1' | '2-7' | '8-30' | '30+'

export function trackReturningVisit(daysSinceFirst: DaysSinceFirst): void {
  emit('returning_visit', { days_since_first: daysSinceFirst })
}

export function trackStarNudgeShown(): void {
  emit('star_nudge_shown')
}

export function trackStarNudgeClicked(): void {
  emit('star_nudge_clicked')
}

export function trackStarNudgeDonated(): void {
  emit('star_nudge_donate_clicked')
}

export function trackSupportDonateClicked(): void {
  emit('support_donate_clicked', { source: 'ad' })
}

/** "What do you use Lightframes for?" after an export. Only the chosen option is sent. */
export function trackSurveyShown(): void {
  emit('survey_shown')
}

export function trackSurveyAnswered(use: 'hobby' | 'pro' | 'social' | 'learning'): void {
  emit('survey_answered', { use })
}

/** "How did you hear about us?" on the same card. Only the chosen option is sent. */
export function trackReferralAnswered(source: string): void {
  emit('referral_answered', { source })
}

/** Optional follow-ups on the thank-you step. Only the chosen option is sent. */
export function trackWhyAnswered(choice: string): void {
  emit('why_answered', { choice })
}

export function trackCloudAiAnswered(choice: string): void {
  emit('cloud_ai_answered', { choice })
}

export function trackCloudPlanAnswered(choice: string): void {
  emit('cloud_plan_answered', { choice })
}

export function trackSurveyDismissed(choice: 'later' | 'never'): void {
  emit('survey_dismissed', { choice })
}

export type FeedbackSource = 'link' | 'export'

export function trackFeedbackOpened(source: FeedbackSource): void {
  emit('feedback_opened', { source })
}

/** Only that an answer was sent and from where. Never its text or the email. */
export function trackFeedbackSent(source: FeedbackSource): void {
  emit('feedback_sent', { source })
}

export function trackExportFailed(format: string, reason: ExportFailReason): void {
  emit('export_failed', { format, reason })
}

export function trackPresetApplied(kind: 'builtin' | 'saved' | 'imported' | 'free_pack' | 'film_pack' | 'welcome_pack'): void {
  emit('preset_applied', { kind })
}

export function trackFreePackDownload(look: string): void {
  emit('free_pack_download', { look })
}

/** Once per tool for this page load. Repeat uses in the same editor session are dropped. */
export function trackToolUsed(tool: EditorTool): void {
  try {
    if (toolsUsed.has(tool)) return
    toolsUsed.add(tool)
    emit('tool_used', { tool })
  } catch {
    // Dedupe bookkeeping must not surface to the UI.
  }
}

export function trackEditTools(patch: Record<string, unknown>): void {
  try {
    for (const tool of toolsForEditPatch(patch)) trackToolUsed(tool)
  } catch {
    // Classification must not surface to the UI.
  }
}

export function trackLocalTool(type: string | undefined): void {
  trackToolUsed(type === 'subject' ? 'subject_mask' : 'local')
}

/** Someone launched an on-device AI feature: interest, whether or not it then completes. */
export function trackAiFeatureStarted(feature: AiFeature): void {
  emit('ai_feature_started', { feature })
}

export function trackAiFeatureCompleted(feature: AiFeature): void {
  emit('ai_feature_completed', { feature })
}

export function trackAiFeatureFailed(feature: AiFeature, reason: AiFailReason): void {
  emit('ai_feature_failed', { feature, reason })
}

export type ParallaxExportFormat = 'mp4' | 'gif'

/** A finished 3D loop. `format` is mp4 or gif. No file names or image data. */
export function trackParallaxExported(format: ParallaxExportFormat): void {
  emit('parallax_exported', { format })
}

/** Built-in looks offered on the first-export guide. Short slugs only. */
const GUIDED_LOOKS = new Set(['warm-film', 'bright-airy', 'bw', 'moody-forest'])

/** Phone layout width. Omitted when the browser cannot answer. */
function deviceTypeProp(): 'mobile' | 'desktop' | null {
  try {
    const query = globalThis.matchMedia?.('(max-width: 767px)')
    if (!query) return null
    return query.matches ? 'mobile' : 'desktop'
  } catch {
    return null
  }
}

function guidedProps(extra?: AnalyticsProps): AnalyticsProps {
  const props: AnalyticsProps = { ...visitProp() }
  const device = deviceTypeProp()
  if (device) props.device_type = device
  if (extra) Object.assign(props, extra)
  return props
}

export function trackGuidedStepShown(): void {
  emit('guided_step_shown', guidedProps())
}

/** `look` is a built-in preset slug. Unknown values are dropped. */
export function trackGuidedLookApplied(look: string): void {
  if (!GUIDED_LOOKS.has(look)) return
  emit('guided_look_applied', guidedProps({ look }))
}

export function trackGuidedStepDismissed(): void {
  emit('guided_step_dismissed', guidedProps())
}

export function trackGuidedExportClicked(): void {
  emit('guided_export_clicked', guidedProps())
}

function visitOnly(): AnalyticsProps {
  return { ...visitProp() }
}

export function trackContinueCardShown(): void {
  emit('continue_card_shown', visitOnly())
}

export function trackContinueCardContinue(): void {
  emit('continue_card_continue', visitOnly())
}

export function trackContinueCardFresh(): void {
  emit('continue_card_fresh', visitOnly())
}

export function trackPresetsBackupExported(): void {
  emit('presets_backup_exported', visitOnly())
}

/** A Lightframes preset backup (the JSON array from Export my presets) was restored. */
export function trackPresetsBackupImported(): void {
  emit('presets_backup_imported', visitOnly())
}

export function trackSavedNoticeShown(): void {
  emit('saved_notice_shown', visitOnly())
}

export type CreatorSource = 'export' | 'footer' | 'header' | 'filmstrip' | 'sidebar' | 'fab' | 'pro' | 'direct'
/** `once` is the one-time price. `monthly` and `yearly` are from the old subscription page. */
export type CreatorPlan = 'once' | 'monthly' | 'yearly'

export function isCreatorPlan(value: unknown): value is CreatorPlan {
  return value === 'once' || value === 'monthly' || value === 'yearly'
}

/** Unknown values become `direct`, so a query string cannot add a new property. */
export function creatorSource(value: string | null | undefined): CreatorSource {
  return value === 'export' ||
    value === 'footer' ||
    value === 'header' ||
    value === 'filmstrip' ||
    value === 'sidebar' ||
    value === 'fab' ||
    value === 'pro' ||
    value === 'direct'
    ? value
    : 'direct'
}

export function trackCreatorView(source: string): void {
  emit('creator_view', { source: creatorSource(source) })
}

/** Where someone asked for Creator (named Pro in code): a limit they hit, or the denoise panel. */
export type ProUnlockSource =
  | 'size'
  | 'batch'
  | 'strength'
  | 'panel'
  | 'denoiseExport'
  | 'upscale4'
  | 'upscaleBatch'
  | 'collageLayout'
  | 'film_pack'
  | 'film_pack_panel'
  | 'export_lut'
  | 'logo_watermark'

export function trackProUnlockClicked(source: ProUnlockSource): void {
  emit('pro_unlock_clicked', { source, ...visitProp() })
}

/** A Creator key was pasted and verified on the device. The key itself is never sent. */
export function trackProActivated(): void {
  emitOnce('pro_activated')
}

export function trackCreatorCtaClick(source: string): void {
  emit('creator_cta_click', { source: creatorSource(source) })
}

export function trackCreatorReserveSubmit(plan: string): void {
  if (!isCreatorPlan(plan)) return
  emit('creator_reserve_submit', { plan })
}

export function trackCreatorReserveSuccess(): void {
  emit('creator_reserve_success')
}

/** @internal Swaps the sender and clears the per-session tool dedupe. */
export function setAnalyticsTransportForTests(next: AnalyticsTransport | null): void {
  toolsUsed.clear()
  onceEvents.clear()
  transport = next ?? defaultTransport
}
