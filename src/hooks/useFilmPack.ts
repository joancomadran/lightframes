import { useSyncExternalStore } from 'react'
import { trackProUnlockClicked, type ProUnlockSource } from '../lib/analytics'
import { hasFilmPack, subscribePro } from '../lib/pro'

const openListeners = new Set<(source: ProUnlockSource) => void>()

export function openFilmPackDialog(source: ProUnlockSource = 'film_pack'): void {
  trackProUnlockClicked(source)
  for (const listener of openListeners) listener(source)
}

export function subscribeFilmPackDialogOpen(listener: (source: ProUnlockSource) => void): () => void {
  openListeners.add(listener)
  return () => openListeners.delete(listener)
}

/** Creator or a Film Pack key unlocks the paid looks. */
export function useFilmPack(): boolean {
  return useSyncExternalStore(subscribePro, hasFilmPack, () => false)
}
