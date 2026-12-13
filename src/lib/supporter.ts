import { trackAdsHidden, trackSupportOpened } from './analytics'

/**
 * "I've supported Lightframes" hides the ad slots on this browser.
 * An honour system: nothing is checked, there is no account, and nothing leaves the device.
 */
export const ADS_HIDDEN_KEY = 'lightframes:ads-hidden'

function browserStore(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/** Where storage cannot be written, the choice holds for this page load. */
let hiddenWithoutStorage = false
const adsListeners = new Set<() => void>()
const supportListeners = new Set<() => void>()

function notify(listeners: Set<() => void>): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A UI subscriber must not break the click.
    }
  }
}

export function adsHidden(): boolean {
  if (hiddenWithoutStorage) return true
  try {
    return browserStore()?.getItem(ADS_HIDDEN_KEY) === '1'
  } catch {
    return false
  }
}

export function hideAds(): void {
  hiddenWithoutStorage = true
  try {
    browserStore()?.setItem(ADS_HIDDEN_KEY, '1')
  } catch {
    // Private mode can block storage. The ads stay hidden for this page load.
  }
  trackAdsHidden()
  notify(adsListeners)
}

export function subscribeAdsHidden(listener: () => void): () => void {
  adsListeners.add(listener)
  return () => adsListeners.delete(listener)
}

export function subscribeSupportOpen(listener: () => void): () => void {
  supportListeners.add(listener)
  return () => supportListeners.delete(listener)
}

/** The ad's corner X opens the support dialog. */
export function openSupport(): void {
  trackSupportOpened()
  notify(supportListeners)
}
