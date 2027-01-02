import { isPro } from './pro'
import type { KeyValueStore } from './starNudge'
import { installNudgeSnapshot, shouldOfferInstall, type InstallNudgeState } from './savedWork'

/** Successful-export count and the last time the coffee tip was closed or used. */
export const COFFEE_TIP_STORAGE_KEY = 'lightframes:coffee-tip'

/** First show on the third successful export, so the first sessions stay quiet. */
export const COFFEE_TIP_MIN_EXPORTS = 3

/** After a dismiss or a coffee click, wait this long before asking again. */
export const COFFEE_TIP_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000

export type CoffeeTipOutcome = 'dismissed' | 'clicked'

export type CoffeeTipState = {
  exports: number
  hiddenUntil?: number
  outcome?: CoffeeTipOutcome
}

export type CoffeeTipDecision = {
  show: boolean
  reason:
    | 'show'
    | 'creator'
    | 'too-soon'
    | 'cooldown'
    | 'survey'
    | 'star'
    | 'install'
}

const listeners = new Set<() => void>()

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function readCoffeeTip(store: KeyValueStore): CoffeeTipState {
  try {
    const raw = store.getItem(COFFEE_TIP_STORAGE_KEY)
    if (!raw) return { exports: 0 }
    const parsed = JSON.parse(raw) as { exports?: unknown; hiddenUntil?: unknown; outcome?: unknown }
    const exports =
      typeof parsed.exports === 'number' && Number.isFinite(parsed.exports) && parsed.exports > 0
        ? Math.floor(parsed.exports)
        : 0
    const state: CoffeeTipState = { exports }
    if (typeof parsed.hiddenUntil === 'number' && Number.isFinite(parsed.hiddenUntil) && parsed.hiddenUntil > 0) {
      state.hiddenUntil = parsed.hiddenUntil
    }
    if (parsed.outcome === 'dismissed' || parsed.outcome === 'clicked') state.outcome = parsed.outcome
    return state
  } catch {
    return { exports: 0 }
  }
}

function writeCoffeeTip(store: KeyValueStore, state: CoffeeTipState): void {
  const payload: CoffeeTipState = { exports: state.exports }
  if (state.hiddenUntil) payload.hiddenUntil = state.hiddenUntil
  if (state.outcome) payload.outcome = state.outcome
  store.setItem(COFFEE_TIP_STORAGE_KEY, JSON.stringify(payload))
}

export function subscribeCoffeeTip(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A UI subscriber must not break the export that just finished.
    }
  }
}

export function coffeeTipDecision(opts: {
  creator: boolean
  exports: number
  hiddenUntil?: number
  now: number
  surveyShown: boolean
  starShown: boolean
  installShown: boolean
}): CoffeeTipDecision {
  if (opts.creator) return { show: false, reason: 'creator' }
  if (opts.surveyShown) return { show: false, reason: 'survey' }
  if (opts.starShown) return { show: false, reason: 'star' }
  if (opts.installShown) return { show: false, reason: 'install' }
  if (!Number.isFinite(opts.exports) || opts.exports < COFFEE_TIP_MIN_EXPORTS) {
    return { show: false, reason: 'too-soon' }
  }
  if (typeof opts.hiddenUntil === 'number' && opts.now < opts.hiddenUntil) {
    return { show: false, reason: 'cooldown' }
  }
  return { show: true, reason: 'show' }
}

/** Whether the post-export install card is on screen for this export. */
export function installPromptVisible(
  state: InstallNudgeState = installNudgeSnapshot(),
  opts: { now?: number; supported: boolean; standalone: boolean } = { supported: false, standalone: false },
): boolean {
  return shouldOfferInstall(state, {
    now: opts.now ?? Date.now(),
    supported: opts.supported,
    standalone: opts.standalone,
  })
}

let pendingShow = false
let snapshot: CoffeeTipState = { exports: 0 }

export function coffeeTipPending(): boolean {
  return pendingShow
}

export function coffeeTipSnapshot(): CoffeeTipState {
  const store = browserStore()
  const next = store ? readCoffeeTip(store) : snapshot
  if (next.exports !== snapshot.exports || next.hiddenUntil !== snapshot.hiddenUntil || next.outcome !== snapshot.outcome) {
    snapshot = next
  }
  return snapshot
}

/**
 * Count one successful export and decide whether the coffee tip may open.
 * Survey, star nudge and the install card always win: this export then stays quiet.
 */
export function noteCoffeeTipExport(
  opts: {
    surveyShown: boolean
    starShown: boolean
    installShown: boolean
    creator?: boolean
  },
  store: KeyValueStore | null = browserStore(),
  now: number = Date.now(),
): boolean {
  const current = store ? readCoffeeTip(store) : { exports: 0 }
  const next: CoffeeTipState = { ...current, exports: current.exports + 1 }
  try {
    if (store) writeCoffeeTip(store, next)
  } catch {
    // Storage can be full or blocked. The count still lives for this decision.
  }
  snapshot = next
  const decision = coffeeTipDecision({
    creator: opts.creator ?? isPro(),
    exports: next.exports,
    hiddenUntil: next.hiddenUntil,
    now,
    surveyShown: opts.surveyShown,
    starShown: opts.starShown,
    installShown: opts.installShown,
  })
  pendingShow = decision.show
  if (pendingShow) notify()
  return pendingShow
}

export function markCoffeeTipOutcome(
  outcome: CoffeeTipOutcome,
  store: KeyValueStore | null = browserStore(),
  now: number = Date.now(),
): void {
  pendingShow = false
  try {
    if (store) {
      const state = readCoffeeTip(store)
      const next = { ...state, outcome, hiddenUntil: now + COFFEE_TIP_COOLDOWN_MS }
      writeCoffeeTip(store, next)
      snapshot = next
    }
  } catch {
    // Storage can be full or blocked. The tip still closes.
  }
  notify()
}

export function dismissCoffeeTipThisExport(): void {
  pendingShow = false
  notify()
}

/** @internal */
export function resetCoffeeTipForTests(): void {
  pendingShow = false
  listeners.clear()
}
