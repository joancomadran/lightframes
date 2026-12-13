import { trackStarNudgeClicked, trackStarNudgeDonated, trackStarNudgeShown } from './analytics'
import { localCalendarDay, parseCalendarDay } from './returningVisit'

/** Successful-export count, the last outcome, and the local day the thank-you modal (GitHub star, coffee) last showed. */
export const STAR_NUDGE_STORAGE_KEY = 'lightframes:star-nudge'

const GITHUB_REPO = 'https://github.com/joancomadran/lightframes'

/** Buy Me a Coffee page. Swap the handle if the account uses a different one. */
const DONATE_URL = 'https://buymeacoffee.com/devcoma'

/** `clicked` is the GitHub star, `donated` the coffee link. */
export type StarNudgeOutcome = 'shown' | 'dismissed' | 'clicked' | 'donated'

export type StarNudgeState = {
  exports: number
  outcome?: StarNudgeOutcome
  /** Local calendar day (`YYYY-MM-DD`) the modal last opened. It opens at most once a day. */
  shownOn?: string
}

export type KeyValueStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const listeners = new Set<() => void>()

export function starNudgeHref(): string {
  return GITHUB_REPO
}

export function donateHref(): string {
  return DONATE_URL
}

export function subscribeStarNudge(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function readStarNudge(store: KeyValueStore): StarNudgeState {
  try {
    const raw = store.getItem(STAR_NUDGE_STORAGE_KEY)
    if (!raw) return { exports: 0 }
    const parsed = JSON.parse(raw) as { exports?: unknown; outcome?: unknown; shownOn?: unknown }
    const exports =
      typeof parsed.exports === 'number' && Number.isFinite(parsed.exports) && parsed.exports > 0
        ? Math.floor(parsed.exports)
        : 0
    const state: StarNudgeState = { exports }
    if (typeof parsed.shownOn === 'string' && parseCalendarDay(parsed.shownOn)) state.shownOn = parsed.shownOn
    if (
      parsed.outcome === 'shown' ||
      parsed.outcome === 'dismissed' ||
      parsed.outcome === 'clicked' ||
      parsed.outcome === 'donated'
    ) {
      state.outcome = parsed.outcome
    }
    return state
  } catch {
    return { exports: 0 }
  }
}

function writeStarNudge(store: KeyValueStore, state: StarNudgeState): void {
  const payload: StarNudgeState = { exports: state.exports }
  if (state.outcome) payload.outcome = state.outcome
  if (state.shownOn) payload.shownOn = state.shownOn
  store.setItem(STAR_NUDGE_STORAGE_KEY, JSON.stringify(payload))
}

/** Where storage cannot be written, the day is kept for this page load instead. */
let shownOnWithoutStorage: string | null = null
const unwritable = new WeakSet<KeyValueStore>()

/**
 * Count one successful export and show the thank-you modal, at most once per local calendar day
 * (the same "visit" the analytics count). A star or coffee click does not change that.
 * `quiet`: another question took this export, so only count it and keep today's slot free.
 * Returns whether the modal opened.
 */
export function noteSuccessfulExport(
  store: KeyValueStore | null = browserStore(),
  now: Date = new Date(),
  { quiet = false }: { quiet?: boolean } = {},
): boolean {
  const today = localCalendarDay(now)
  const state: StarNudgeState = store ? readStarNudge(store) : { exports: 0 }
  const usable = store !== null && !unwritable.has(store)
  const lastShown = usable ? state.shownOn : shownOnWithoutStorage
  const show = !quiet && lastShown !== today
  try {
    if (store) {
      writeStarNudge(
        store,
        show ? { exports: state.exports + 1, outcome: 'shown', shownOn: today } : { ...state, exports: state.exports + 1 },
      )
    }
  } catch {
    // Storage can be full or blocked. Fall back to this page load.
    if (store) unwritable.add(store)
  }
  if (!show) return false
  if (!store || unwritable.has(store)) shownOnWithoutStorage = today
  trackStarNudgeShown()
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A UI subscriber must not break the export that just finished.
    }
  }
  return true
}

/** Remember how the modal was closed. A click still reports if storage fails. */
export function markStarNudgeOutcome(
  outcome: 'dismissed' | 'clicked' | 'donated',
  store: KeyValueStore | null = browserStore(),
): void {
  try {
    if (store) {
      const state = readStarNudge(store)
      writeStarNudge(store, { ...state, outcome })
    }
  } catch {
    // Storage can be full or blocked. Dismiss and the click event still proceed.
  }
  if (outcome === 'clicked') trackStarNudgeClicked()
  if (outcome === 'donated') trackStarNudgeDonated()
}
