/**
 * Shared request guards for the site's small API routes.
 * The IP used for rate limiting stays in memory for this process and is never sent anywhere.
 */

/** Same-site requests only. A request without an Origin header (curl, server) is allowed. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  let originHost = ''
  try {
    originHost = new URL(origin).host
  } catch {
    return false
  }
  const host = request.headers.get('host')?.split(',')[0]?.trim() ?? ''
  if (host && originHost === host) return true
  const forwarded = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ?? ''
  return Boolean(forwarded) && originHost === forwarded
}

/** Non-cryptographic mix so the limiter key is not the raw address. Not stored anywhere else. */
export function rateKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  const input = forwarded || request.headers.get('host') || 'local'
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

export type RateLimiter = {
  /** True when `key` has used up its requests in the window. Counts this request otherwise. */
  limited(key: string, now: number): boolean
  reset(): void
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    limited(key, now) {
      const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs)
      if (recent.length >= limit) {
        hits.set(key, recent)
        return true
      }
      recent.push(now)
      hits.set(key, recent)
      if (hits.size > 2000) {
        const oldest = hits.keys().next().value
        if (oldest) hits.delete(oldest)
      }
      return false
    },
    reset() {
      hits.clear()
    },
  }
}

/** A plausible address, not full RFC 5322. */
export function isEmail(value: string): boolean {
  if (value.length < 3 || value.length > 320) return false
  const at = value.indexOf('@')
  if (at <= 0 || at !== value.lastIndexOf('@')) return false
  const local = value.slice(0, at)
  const domain = value.slice(at + 1)
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) && /^[a-z0-9.-]+$/i.test(domain)
}

/** Bots fill the hidden `company_website` field; people never see it. */
export function honeypotFilled(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const field = (value as Record<string, unknown>).company_website
  return typeof field === 'string' && field.trim() !== ''
}
