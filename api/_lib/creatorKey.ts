/**
 * Issue a Lightframes Creator key. Same format as scripts/pro-key.mjs and
 * src/lib/pro.ts: LF-CREATOR-<payload>.<signature>, Ed25519, no personal data.
 */
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto'

export const CREATOR_KEY_PREFIX = 'LF-CREATOR-'
export const FILM_KEY_PREFIX = 'LF-FILM-'
export const WELCOME_KEY_PREFIX = 'LF-WELCOME-'

const base64url = (bytes: Buffer | Uint8Array) => Buffer.from(bytes).toString('base64url')

/** Vercel stores multiline PEMs as a single line with `\n`. Accept both. */
export function normalizePrivateKeyPem(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.includes('\\n') ? trimmed.replace(/\\n/g, '\n') : trimmed
}

export type IssueCreatorKeyOptions = {
  now?: number
  /** Stable id so a Polar retry of the same order emails the same key. */
  orderId?: string
}

/** A signed key for `privateKeyPem`. Payload is a random (or order-derived) id and the issue day. */
export function issueCreatorKey(privateKeyPem: string, options: IssueCreatorKeyOptions = {}): string {
  const now = options.now ?? Date.now()
  const id = options.orderId
    ? base64url(createHash('sha256').update(`lightframes-creator:${options.orderId}`).digest().subarray(0, 9))
    : base64url(randomBytes(9))
  const payload = { v: 1, p: 'pro', i: id, t: Math.floor(now / 86_400_000) }
  const body = Buffer.from(JSON.stringify(payload))
  const signature = sign(null, body, createPrivateKey(normalizePrivateKeyPem(privateKeyPem)))
  return `${CREATOR_KEY_PREFIX}${base64url(body)}.${base64url(signature)}`
}

/** A signed Film Pack key. Creator keys still unlock the pack; this one unlocks only the pack. */
export function issueFilmPackKey(privateKeyPem: string, options: IssueCreatorKeyOptions = {}): string {
  const now = options.now ?? Date.now()
  const id = options.orderId
    ? base64url(createHash('sha256').update(`lightframes-film:${options.orderId}`).digest().subarray(0, 9))
    : base64url(randomBytes(9))
  const payload = { v: 1, p: 'film', i: id, t: Math.floor(now / 86_400_000) }
  const body = Buffer.from(JSON.stringify(payload))
  const signature = sign(null, body, createPrivateKey(normalizePrivateKeyPem(privateKeyPem)))
  return `${FILM_KEY_PREFIX}${base64url(body)}.${base64url(signature)}`
}

/** A signed welcome pack key. Creator keys still unlock the pack; this one unlocks only the pack. */
export function issueWelcomeKey(privateKeyPem: string, options: IssueCreatorKeyOptions = {}): string {
  const now = options.now ?? Date.now()
  const id = options.orderId
    ? base64url(createHash('sha256').update(`lightframes-welcome:${options.orderId}`).digest().subarray(0, 9))
    : base64url(randomBytes(9))
  const payload = { v: 1, p: 'welcome', i: id, t: Math.floor(now / 86_400_000) }
  const body = Buffer.from(JSON.stringify(payload))
  const signature = sign(null, body, createPrivateKey(normalizePrivateKeyPem(privateKeyPem)))
  return `${WELCOME_KEY_PREFIX}${base64url(body)}.${base64url(signature)}`
}
