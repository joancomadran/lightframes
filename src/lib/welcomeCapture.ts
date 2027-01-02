import { isPro } from './pro'
import type { KeyValueStore } from './starNudge'
import { coffeeTipPending } from './coffeeTip'

export const WELCOME_CAPTURE_STORAGE_KEY = 'lightframes:welcome-capture'
export const WELCOME_CAPTURE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000

export type WelcomeCaptureState = {
  subscribed?: boolean
  hiddenUntil?: number
}

export type WelcomeCaptureDecision = {
  show: boolean
  reason: 'show' | 'creator' | 'subscribed' | 'survey' | 'star' | 'install' | 'coffee' | 'cooldown' | 'idle'
}

function browserStore(): KeyValueStore | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

export function readWelcomeCapture(store: KeyValueStore): WelcomeCaptureState {
  try {
    const raw = store.getItem(WELCOME_CAPTURE_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as WelcomeCaptureState
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeWelcomeCapture(store: KeyValueStore, state: WelcomeCaptureState): void {
  store.setItem(WELCOME_CAPTURE_STORAGE_KEY, JSON.stringify(state))
}

export function welcomeCaptureDecision(opts: {
  creator: boolean
  subscribed: boolean
  hiddenUntil?: number
  now: number
  surveyShown: boolean
  starShown: boolean
  installShown: boolean
  coffeeShown: boolean
  requested: boolean
}): WelcomeCaptureDecision {
  if (opts.creator) return { show: false, reason: 'creator' }
  if (opts.subscribed) return { show: false, reason: 'subscribed' }
  if (opts.surveyShown) return { show: false, reason: 'survey' }
  if (opts.starShown) return { show: false, reason: 'star' }
  if (opts.installShown) return { show: false, reason: 'install' }
  if (opts.coffeeShown) return { show: false, reason: 'coffee' }
  if (typeof opts.hiddenUntil === 'number' && opts.now < opts.hiddenUntil) {
    return { show: false, reason: 'cooldown' }
  }
  if (!opts.requested) return { show: false, reason: 'idle' }
  return { show: true, reason: 'show' }
}

let pendingShow = false
let lastFlags = { surveyShown: false, starShown: false, installShown: false }
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

export function subscribeWelcomeCaptureState(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function welcomeCapturePending(): boolean {
  return pendingShow
}

export function welcomeCaptureSubscribed(store: KeyValueStore | null = browserStore()): boolean {
  return Boolean(store && readWelcomeCapture(store).subscribed)
}

/**
 * After a successful export. Survey, star, install and the coffee tip always win.
 */
export function noteWelcomeCaptureExport(
  opts: { surveyShown: boolean; starShown: boolean; installShown: boolean },
  store: KeyValueStore | null = browserStore(),
  now: number = Date.now(),
): boolean {
  lastFlags = opts
  const state = store ? readWelcomeCapture(store) : {}
  const decision = welcomeCaptureDecision({
    creator: isPro(),
    subscribed: Boolean(state.subscribed),
    hiddenUntil: state.hiddenUntil,
    now,
    surveyShown: opts.surveyShown,
    starShown: opts.starShown,
    installShown: opts.installShown,
    coffeeShown: coffeeTipPending(),
    requested: true,
  })
  pendingShow = decision.show
  notify()
  return pendingShow
}

export function dismissWelcomeCapture(
  store: KeyValueStore | null = browserStore(),
  now: number = Date.now(),
): void {
  pendingShow = false
  try {
    if (store) {
      const state = readWelcomeCapture(store)
      writeWelcomeCapture(store, { ...state, hiddenUntil: now + WELCOME_CAPTURE_COOLDOWN_MS })
    }
  } catch {
    // The card still closes for this session.
  }
  notify()
}

export function markWelcomeSubscribed(store: KeyValueStore | null = browserStore()): void {
  pendingShow = false
  try {
    if (store) writeWelcomeCapture(store, { ...readWelcomeCapture(store), subscribed: true })
  } catch {
    // Unlock still works in this browser.
  }
  notify()
}

export function welcomeCaptureFlags(): typeof lastFlags {
  return lastFlags
}

/** @internal */
export function resetWelcomeCaptureForTests(): void {
  pendingShow = false
  lastFlags = { surveyShown: false, starShown: false, installShown: false }
  listeners.clear()
}
