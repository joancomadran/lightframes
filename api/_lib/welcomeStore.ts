/**
 * Scheduled welcome email ids, keyed by a hash of the address.
 * Production uses the same Vercel Runtime Cache as key recovery.
 */
import { recoverHash } from './recoverStore.js'

export type WelcomeScheduleStore = {
  get(key: string): Promise<string[] | null>
  set(key: string, ids: string[], ttlSec: number): Promise<void>
}

export function welcomeScheduleKey(email: string): string {
  return `welcome:sched:${recoverHash(email)}`
}

export function memoryWelcomeStore(): WelcomeScheduleStore {
  const rows = new Map<string, string[]>()
  return {
    async get(key) {
      return rows.get(key) ?? null
    },
    async set(key, ids) {
      rows.set(key, ids)
    },
  }
}

export async function vercelWelcomeStore(): Promise<WelcomeScheduleStore | null> {
  try {
    const { getCache } = await import('@vercel/functions')
    const cache = getCache()
    return {
      async get(key) {
        const value = await cache.get(key)
        return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null
      },
      async set(key, ids, ttlSec) {
        await cache.set(key, ids, { ttl: Math.max(1, ttlSec), name: 'welcome-mail' })
      },
    }
  } catch {
    return null
  }
}

export async function defaultWelcomeStore(): Promise<WelcomeScheduleStore | null> {
  if (process.env.VERCEL) return vercelWelcomeStore()
  return memoryWelcomeStore()
}
