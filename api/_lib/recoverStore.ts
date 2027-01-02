/**
 * Counters for key recovery. Production uses Vercel Runtime Cache, which this
 * project already runs on. Local `astro dev` falls back to memory in this process.
 * Keys are hashes: the email address and IP are not stored.
 */
import { createHash } from 'node:crypto'

export type RecoverBucket = { n: number; exp: number }

export type RecoverStore = {
  get(key: string): Promise<RecoverBucket | null>
  set(key: string, value: RecoverBucket, ttlSec: number): Promise<void>
}

export function recoverHash(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function memoryRecoverStore(now: () => number = () => Date.now()): RecoverStore {
  const rows = new Map<string, RecoverBucket>()
  return {
    async get(key) {
      const row = rows.get(key)
      if (!row || row.exp <= now()) {
        rows.delete(key)
        return null
      }
      return row
    },
    async set(key, value) {
      rows.set(key, value)
    },
  }
}

function asBucket(value: unknown): RecoverBucket | null {
  if (!value || typeof value !== 'object') return null
  const row = value as { n?: unknown; exp?: unknown }
  if (typeof row.n !== 'number' || typeof row.exp !== 'number') return null
  return { n: row.n, exp: row.exp }
}

export async function vercelRecoverStore(): Promise<RecoverStore | null> {
  try {
    const { getCache } = await import('@vercel/functions')
    const cache = getCache()
    return {
      async get(key) {
        return asBucket(await cache.get(key))
      },
      async set(key, value, ttlSec) {
        await cache.set(key, value, { ttl: Math.max(1, ttlSec), name: 'recover-key' })
      },
    }
  } catch {
    return null
  }
}

export async function defaultRecoverStore(): Promise<RecoverStore | null> {
  if (process.env.VERCEL) return vercelRecoverStore()
  return memoryRecoverStore()
}

/** True when this key is still under `limit` inside `windowMs`. Increments on success. */
export async function takeRecoverSlot(
  store: RecoverStore,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<boolean> {
  const current = await store.get(key)
  const live = current && current.exp > now ? current : null
  if (live && live.n >= limit) return false
  const exp = live?.exp ?? now + windowMs
  const ttlSec = Math.max(1, Math.ceil((exp - now) / 1000))
  await store.set(key, { n: (live?.n ?? 0) + 1, exp }, ttlSec)
  return true
}
