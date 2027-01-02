import {
  trackCloudAiAnswered,
  trackCloudPlanAnswered,
  trackReferralAnswered,
  trackSurveyAnswered,
  trackSurveyDismissed,
  trackSurveyShown,
  trackWhyAnswered,
} from './analytics'
import { noteCoffeeTipExport } from './coffeeTip'
import { noteWelcomeCaptureExport } from './welcomeCapture'
import { noteSuccessfulExport, type KeyValueStore } from './starNudge'

/**
 * "What do you use Lightframes for?" after an export, until it is answered or turned off.
 * Stored as `{"status":"answered","use":"hobby"}`, `{"status":"never"}` or `{"status":"later","until":<ms>}`.
 */
export const SURVEY_STORAGE_KEY = 'lightframes:survey'

/** "Not now" keeps the question away for a week. */
export const SURVEY_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000

export const SURVEY_USES = ['hobby', 'pro', 'social', 'learning'] as const
export type SurveyUse = (typeof SURVEY_USES)[number]

export type SurveyState =
  | { status: 'open' }
  | { status: 'answered'; use: SurveyUse }
  | { status: 'never' }
  | { status: 'later'; until: number }

export function isSurveyUse(value: unknown): value is SurveyUse {
  return typeof value === 'string' && (SURVEY_USES as readonly string[]).includes(value)
}

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/** Where storage cannot be written, the latest state lives for this page load. */
let memoryState: SurveyState | null = null
/** At most once per page load, whatever storage says. */
let shownThisSession = false

export function readSurvey(store: KeyValueStore | null = browserStore()): SurveyState {
  if (memoryState) return memoryState
  try {
    const raw = store?.getItem(SURVEY_STORAGE_KEY)
    if (!raw) return { status: 'open' }
    const parsed = JSON.parse(raw) as { status?: unknown; use?: unknown; until?: unknown }
    if (parsed.status === 'answered' && isSurveyUse(parsed.use)) return { status: 'answered', use: parsed.use }
    if (parsed.status === 'never') return { status: 'never' }
    if (parsed.status === 'later' && typeof parsed.until === 'number' && Number.isFinite(parsed.until)) {
      return { status: 'later', until: parsed.until }
    }
    return { status: 'open' }
  } catch {
    return { status: 'open' }
  }
}

function writeSurvey(state: Exclude<SurveyState, { status: 'open' }>, store: KeyValueStore | null): void {
  memoryState = null
  try {
    if (!store) throw new Error('no storage')
    store.setItem(SURVEY_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private mode can block storage. Keep the answer for this page load.
    memoryState = state
  }
}

export function shouldShowSurvey(store: KeyValueStore | null = browserStore(), now: number = Date.now()): boolean {
  if (shownThisSession) return false
  const state = readSurvey(store)
  if (state.status === 'open') return true
  if (state.status === 'later') return now >= state.until
  return false
}

/** The answer given, to add to a "What's missing?" email. */
export function surveyUse(store: KeyValueStore | null = browserStore()): SurveyUse | undefined {
  const state = readSurvey(store)
  return state.status === 'answered' ? state.use : undefined
}

export function answerSurvey(use: SurveyUse, store: KeyValueStore | null = browserStore()): void {
  writeSurvey({ status: 'answered', use }, store)
  trackSurveyAnswered(use)
}

export function snoozeSurvey(store: KeyValueStore | null = browserStore(), now: number = Date.now()): void {
  // Answered stays answered: closing the thank-you step is not a "not now".
  if (readSurvey(store).status === 'answered') return
  writeSurvey({ status: 'later', until: now + SURVEY_SNOOZE_MS }, store)
  trackSurveyDismissed('later')
}

export function neverSurvey(store: KeyValueStore | null = browserStore()): void {
  if (readSurvey(store).status === 'answered') return
  writeSurvey({ status: 'never' }, store)
  trackSurveyDismissed('never')
}

const listeners = new Set<() => void>()

export function subscribeSurvey(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** True while the question is on screen: the thank-you waits for it to close. */
let active = false
const closeListeners = new Set<() => void>()

export function surveyActive(): boolean {
  return active
}

/** Runs once, when the question closes (or now, if it is not open). */
export function afterSurveyCloses(listener: () => void): void {
  if (!active) {
    listener()
    return
  }
  closeListeners.add(listener)
}

/** The question showed the star and coffee itself: the thank-you modal waiting for it is not needed. */
export function dropAfterSurvey(): void {
  closeListeners.clear()
}

/** The dialog calls this however it closes: answered, "Not now", "Don't ask again", ×. */
export function surveyClosed(): void {
  if (!active) return
  active = false
  const pending = [...closeListeners]
  closeListeners.clear()
  for (const listener of pending) {
    try {
      listener()
    } catch {
      // One subscriber must not stop the others.
    }
  }
}

/**
 * Call once per finished export (a batch counts once). When due, the question opens first;
 * the thank-you modal of the same export (if today's is still due) follows once it closes.
 * Returns whether the question opened.
 */
export function noteExportDone(store: KeyValueStore | null = browserStore(), now: Date = new Date()): boolean {
  let ask = false
  try {
    ask = shouldShowSurvey(store, now.getTime())
  } catch {
    ask = false
  }
  if (ask) {
    shownThisSession = true
    active = true
  }
  const starShown = noteSuccessfulExport(store, now)
  try {
    noteCoffeeTipExport({ surveyShown: ask, starShown, installShown: false }, store, now.getTime())
  } catch {
    // The coffee tip is optional. A failure here must not undo the export.
  }
  try {
    noteWelcomeCaptureExport({ surveyShown: ask, starShown, installShown: false }, store, now.getTime())
  } catch {
    // The welcome card is optional. A failure here must not undo the export.
  }
  if (!ask) return false
  trackSurveyShown()
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A UI subscriber must not break the export that just finished.
    }
  }
  return true
}

/** @internal */
export function resetSurveyForTests(): void {
  memoryState = null
  shownThisSession = false
  active = false
  closeListeners.clear()
  memoryReferral = null
  memoryWhy = null
  memoryCloudAi = null
  memoryCloudPlan = null
}

/** "How did you hear about Lightframes?" asked on the thank-you step, once. Kept apart from the use answer. */
export const REFERRAL_STORAGE_KEY = 'lightframes:referral'

export const REFERRAL_SOURCES = ['google', 'chatgpt', 'claude', 'gemini', 'perplexity', 'x', 'instagram', 'tiktok', 'youtube', 'reddit', 'github', 'friend', 'other'] as const
export type ReferralSource = (typeof REFERRAL_SOURCES)[number]

export function isReferralSource(value: unknown): value is ReferralSource {
  return typeof value === 'string' && (REFERRAL_SOURCES as readonly string[]).includes(value)
}

let memoryReferral: ReferralSource | null = null

/** The answer given, if any: also added to a "What's missing?" email. */
export function readReferral(store: KeyValueStore | null = browserStore()): ReferralSource | undefined {
  if (memoryReferral) return memoryReferral
  try {
    const raw = store?.getItem(REFERRAL_STORAGE_KEY)
    return isReferralSource(raw) ? raw : undefined
  } catch {
    return undefined
  }
}

export function answerReferral(source: ReferralSource, store: KeyValueStore | null = browserStore()): void {
  if (readReferral(store) === source) return
  memoryReferral = null
  try {
    if (!store) throw new Error('no storage')
    store.setItem(REFERRAL_STORAGE_KEY, source)
  } catch {
    memoryReferral = source
  }
  trackReferralAnswered(source)
}

/** Drop a thank-you answer so the question can be left unanswered again. */
function clearStored(key: string, clearMemory: () => void, store: KeyValueStore | null): void {
  clearMemory()
  try {
    if (!store) return
    if ('removeItem' in store && typeof store.removeItem === 'function') store.removeItem(key)
    else store.setItem(key, '')
  } catch {
    // Private mode can block storage. The in-memory answer is already cleared.
  }
}

export function clearReferral(store: KeyValueStore | null = browserStore()): void {
  clearStored(REFERRAL_STORAGE_KEY, () => {
    memoryReferral = null
  }, store)
}

/** Optional follow-ups on the thank-you step. Each answer is kept once, like the referral. */
export const WHY_STORAGE_KEY = 'lightframes:why'
export const WHY_CHOICES = ['free', 'local', 'once', 'ai', 'presets', 'raw'] as const
export type WhyChoice = (typeof WHY_CHOICES)[number]

export const CLOUD_AI_STORAGE_KEY = 'lightframes:cloud-ai'
export const CLOUD_AI_CHOICES = ['yes', 'local_only', 'no'] as const
export type CloudAiChoice = (typeof CLOUD_AI_CHOICES)[number]

export const CLOUD_PLAN_STORAGE_KEY = 'lightframes:cloud-plan'
export const CLOUD_PLAN_CHOICES = ['pay', 'none'] as const
export type CloudPlanChoice = (typeof CLOUD_PLAN_CHOICES)[number]

function isChoice<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return typeof value === 'string' && (choices as readonly string[]).includes(value)
}

export function isWhyChoice(value: unknown): value is WhyChoice {
  return isChoice(value, WHY_CHOICES)
}

export function isCloudAiChoice(value: unknown): value is CloudAiChoice {
  return isChoice(value, CLOUD_AI_CHOICES)
}

export function isCloudPlanChoice(value: unknown): value is CloudPlanChoice {
  return isChoice(value, CLOUD_PLAN_CHOICES)
}

let memoryWhy: WhyChoice | null = null
let memoryCloudAi: CloudAiChoice | null = null
let memoryCloudPlan: CloudPlanChoice | null = null

function readChoice<T extends string>(
  key: string,
  memory: T | null,
  guard: (value: unknown) => value is T,
  store: KeyValueStore | null,
): T | undefined {
  if (memory) return memory
  try {
    const raw = store?.getItem(key)
    return guard(raw) ? raw : undefined
  } catch {
    return undefined
  }
}

function writeChoice<T extends string>(
  key: string,
  value: T,
  current: T | undefined,
  setMemory: (value: T | null) => void,
  store: KeyValueStore | null,
): boolean {
  if (current === value) return false
  setMemory(null)
  try {
    if (!store) throw new Error('no storage')
    store.setItem(key, value)
  } catch {
    setMemory(value)
  }
  return true
}

export function readWhy(store: KeyValueStore | null = browserStore()): WhyChoice | undefined {
  return readChoice(WHY_STORAGE_KEY, memoryWhy, isWhyChoice, store)
}

export function answerWhy(choice: WhyChoice, store: KeyValueStore | null = browserStore()): void {
  if (!writeChoice(WHY_STORAGE_KEY, choice, readWhy(store), (value) => { memoryWhy = value }, store)) return
  trackWhyAnswered(choice)
}

export function readCloudAi(store: KeyValueStore | null = browserStore()): CloudAiChoice | undefined {
  return readChoice(CLOUD_AI_STORAGE_KEY, memoryCloudAi, isCloudAiChoice, store)
}

export function answerCloudAi(choice: CloudAiChoice, store: KeyValueStore | null = browserStore()): void {
  if (!writeChoice(CLOUD_AI_STORAGE_KEY, choice, readCloudAi(store), (value) => { memoryCloudAi = value }, store)) return
  trackCloudAiAnswered(choice)
}

export function readCloudPlan(store: KeyValueStore | null = browserStore()): CloudPlanChoice | undefined {
  return readChoice(CLOUD_PLAN_STORAGE_KEY, memoryCloudPlan, isCloudPlanChoice, store)
}

export function answerCloudPlan(choice: CloudPlanChoice, store: KeyValueStore | null = browserStore()): void {
  if (!writeChoice(CLOUD_PLAN_STORAGE_KEY, choice, readCloudPlan(store), (value) => { memoryCloudPlan = value }, store)) return
  trackCloudPlanAnswered(choice)
}

export function clearWhy(store: KeyValueStore | null = browserStore()): void {
  clearStored(WHY_STORAGE_KEY, () => {
    memoryWhy = null
  }, store)
}

export function clearCloudAi(store: KeyValueStore | null = browserStore()): void {
  clearStored(CLOUD_AI_STORAGE_KEY, () => {
    memoryCloudAi = null
  }, store)
}

export function clearCloudPlan(store: KeyValueStore | null = browserStore()): void {
  clearStored(CLOUD_PLAN_STORAGE_KEY, () => {
    memoryCloudPlan = null
  }, store)
}
