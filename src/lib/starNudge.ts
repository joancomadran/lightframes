import { trackStarNudgeClicked, trackStarNudgeDonated, trackStarNudgeShown } from './analytics'

/** Successful-export count and whether the thank-you modal (GitHub star, coffee) has already been shown. */
export const STAR_NUDGE_STORAGE_KEY = 'lightframes:star-nudge'

const GITHUB_REPO = 'https://github.com/joancomadran/lightframes'

/** Buy Me a Coffee page. Swap the handle if the account uses a different one. */
const DONATE_URL = 'https://buymeacoffee.com/devcoma'

/** `clicked` is the GitHub star, `donated` the coffee link. */
export type StarNudgeOutcome = 'shown' | 'dismissed' | 'clicked' | 'donated'

export type StarNudgeState = {
  exports: number
  outcome?: StarNudgeOutcome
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
    const parsed = JSON.parse(raw) as { exports?: unknown; outcome?: unknown }
    const exports =
      typeof parsed.exports === 'number' && Number.isFinite(parsed.exports) && parsed.exports > 0
        ? Math.floor(parsed.exports)
        : 0
    const state: StarNudgeState = { exports }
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
  store.setItem(STAR_NUDGE_STORAGE_KEY, JSON.stringify(payload))
}

/**
 * Count one successful export and show the thank-you modal. It opens after every export,
 * even when storage is blocked; the stored count and last outcome are only bookkeeping.
 */
export function noteSuccessfulExport(store: KeyValueStore | null = browserStore()): boolean {
  try {
    if (store) {
      const state = readStarNudge(store)
      writeStarNudge(store, { exports: state.exports + 1, outcome: 'shown' })
    }
  } catch {
    // Storage can be full or blocked. The modal still shows.
  }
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
      writeStarNudge(store, { exports: state.exports, outcome })
    }
  } catch {
    // Storage can be full or blocked. Dismiss and the click event still proceed.
  }
  if (outcome === 'clicked') trackStarNudgeClicked()
  if (outcome === 'donated') trackStarNudgeDonated()
}
