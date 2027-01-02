import { useSyncExternalStore } from 'react'
import { hasWelcomePack, subscribePro } from '../lib/pro'

const listeners = new Set<() => void>()
let open = false

export function openWelcomeCapture(): void {
  open = true
  for (const listener of listeners) listener()
}

export function closeWelcomeCapture(): void {
  open = false
  for (const listener of listeners) listener()
}

export function welcomeCaptureOpen(): boolean {
  return open
}

export function subscribeWelcomeCapture(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWelcomePack(): boolean {
  return useSyncExternalStore(subscribePro, hasWelcomePack, () => false)
}

export function useWelcomeCaptureOpen(): boolean {
  return useSyncExternalStore(subscribeWelcomeCapture, welcomeCaptureOpen, () => false)
}
