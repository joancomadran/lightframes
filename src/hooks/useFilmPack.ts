import { useSyncExternalStore } from 'react'
import { trackProUnlockClicked, type ProUnlockSource } from '../lib/analytics'
import { hasFilmPack, subscribePro } from '../lib/pro'

export type FilmPackDialogOpen = {
  source: ProUnlockSource
  keyEntry?: boolean
  checkout?: 'pending' | 'activated' | 'emailed'
}

const openListeners = new Set<(open: FilmPackDialogOpen) => void>()

export function openFilmPackDialog(
  source: ProUnlockSource = 'film_pack',
  keyEntry = false,
  checkout?: FilmPackDialogOpen['checkout'],
): void {
  if (!checkout) trackProUnlockClicked(source)
  for (const listener of openListeners) listener({ source, keyEntry, checkout })
}

export function subscribeFilmPackDialogOpen(listener: (open: FilmPackDialogOpen) => void): () => void {
  openListeners.add(listener)
  return () => openListeners.delete(listener)
}

/** Creator or a Film Pack key unlocks the paid looks. */
export function useFilmPack(): boolean {
  return useSyncExternalStore(subscribePro, hasFilmPack, () => false)
}
