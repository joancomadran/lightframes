import { useSyncExternalStore } from 'react'
import { trackProUnlockClicked, type ProUnlockSource } from '../lib/analytics'
import { isPro, subscribePro } from '../lib/pro'

const openListeners = new Set<(source: ProUnlockSource) => void>()

/** Open the Pro dialog from a limit or a button; `source` says which, for the stats. */
export function openProDialog(source: ProUnlockSource): void {
  trackProUnlockClicked(source)
  for (const listener of openListeners) listener(source)
}

/** The Pro dialog listens here. */
export function subscribeProDialogOpen(listener: (source: ProUnlockSource) => void): () => void {
  openListeners.add(listener)
  return () => openListeners.delete(listener)
}

/** Whether a verified Pro key is stored in this browser. */
export function usePro(): boolean {
  return useSyncExternalStore(subscribePro, isPro, () => false)
}
