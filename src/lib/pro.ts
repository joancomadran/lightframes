/*
 * Lightframes Creator: a one-time unlock, checked on the device. The code calls
 * it "pro" (names, storage key, analytics events): that was its first name.
 *
 * A Creator key is a small payload signed with Ed25519. The browser checks the
 * signature against PRO_PUBLIC_KEY with WebCrypto: no server, no account and
 * nothing sent anywhere. The key holds no name or email, only a random id and
 * the day it was issued. `scripts/pro-key.mjs` makes keys with the private key.
 *
 * The code is open source, so this is not DRM: it keeps paying easy and honest,
 * not impossible to get around.
 */

/** Raw Ed25519 public key, base64url. Its private half signs keys and never ships. */
export const PRO_PUBLIC_KEY = 'qYFiyJ1ctENNtQjSvO0yQ3qQy2F6rM4UsGnHPtvzQ3I'

/** New keys start with LF-CREATOR-. LF-PRO- is the first name and still works. */
export const PRO_KEY_PREFIX = 'LF-CREATOR-'
/** Film Pack keys. Creator keys also unlock the pack. */
export const FILM_KEY_PREFIX = 'LF-FILM-'
const PRO_KEY_PREFIXES = [PRO_KEY_PREFIX, 'LF-PRO-', FILM_KEY_PREFIX]

/** The strength noise reduction starts at, on the photo and in the export. */
export const DEFAULT_DENOISE_STRENGTH = 0.8

const STORAGE_KEY = 'lightframes-pro-key'

export type LicenseKind = 'pro' | 'film'
export type ProPayload = { v: 1; p: LicenseKind; i: string; t: number }

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

/** Split a pasted key into its signed bytes, signature and payload. Spaces and line breaks are ignored. */
export function parseProKey(key: string): { signed: Uint8Array<ArrayBuffer>; signature: Uint8Array<ArrayBuffer>; payload: ProPayload } | null {
  const compact = key.replace(/\s+/g, '')
  const prefix = PRO_KEY_PREFIXES.find((candidate) => compact.startsWith(candidate))
  if (!prefix) return null
  const [body, sig, extra] = compact.slice(prefix.length).split('.')
  if (!body || !sig || extra !== undefined) return null
  const signed = fromBase64Url(body)
  const signature = fromBase64Url(sig)
  if (!signed || !signature || signature.length !== 64) return null
  try {
    const payload = JSON.parse(new TextDecoder().decode(signed)) as Partial<ProPayload>
    if (payload.v !== 1 || (payload.p !== 'pro' && payload.p !== 'film') || typeof payload.i !== 'string' || typeof payload.t !== 'number') return null
    return { signed, signature, payload: payload as ProPayload }
  } catch {
    return null
  }
}

/** True when the key is well formed and signed by PRO_PUBLIC_KEY. */
export async function verifyProKey(key: string, publicKey = PRO_PUBLIC_KEY): Promise<boolean> {
  const parsed = parseProKey(key)
  const raw = fromBase64Url(publicKey)
  if (!parsed || !raw || raw.length !== 32) return false
  try {
    const cryptoKey = await crypto.subtle.importKey('raw', raw, { name: 'Ed25519' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'Ed25519' }, cryptoKey, parsed.signature, parsed.signed)
  } catch {
    // No Ed25519 in this browser, or a malformed key.
    return false
  }
}

/* ------------------------------------------------------------------ state */

let active = false
let film = false
let checked = false
const listeners = new Set<() => void>()

function applyVerified(payload: ProPayload | null, ok: boolean): void {
  active = Boolean(ok && payload?.p === 'pro')
  film = Boolean(ok && (payload?.p === 'pro' || payload?.p === 'film'))
}

function notify() {
  for (const listener of listeners) listener()
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Check the stored key once per page load. */
function checkStored(): void {
  if (checked) return
  checked = true
  const stored = readStored()
  if (!stored) return
  void verifyProKey(stored).then((ok) => {
    const payload = ok ? parseProKey(stored)?.payload ?? null : null
    const nextPro = Boolean(ok && payload?.p === 'pro')
    const nextFilm = Boolean(ok && (payload?.p === 'pro' || payload?.p === 'film'))
    if (nextPro === active && nextFilm === film) return
    applyVerified(payload, ok)
    notify()
  })
}

export function subscribePro(listener: () => void): () => void {
  checkStored()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isPro(): boolean {
  checkStored()
  return active
}

/** Creator keys and Film Pack keys both unlock the paid looks. */
export function hasFilmPack(): boolean {
  checkStored()
  return film
}

/** Store a valid Creator or Film Pack key. Null, and nothing stored, when it does not verify. */
export async function activateLicense(key: string): Promise<LicenseKind | null> {
  const compact = key.replace(/\s+/g, '')
  if (!(await verifyProKey(compact))) return null
  const parsed = parseProKey(compact)
  if (!parsed) return null
  try {
    localStorage.setItem(STORAGE_KEY, compact)
  } catch {
    // Private mode: the key still works until the page closes.
  }
  checked = true
  applyVerified(parsed.payload, true)
  notify()
  return parsed.payload.p
}

/** Store and turn on a valid Creator key. A Film Pack key does not unlock Creator. */
export async function activatePro(key: string): Promise<boolean> {
  const compact = key.replace(/\s+/g, '')
  if (!(await verifyProKey(compact))) return false
  const parsed = parseProKey(compact)
  if (!parsed || parsed.payload.p !== 'pro') return false
  try {
    localStorage.setItem(STORAGE_KEY, compact)
  } catch {
    // Private mode: Pro still works until the page closes.
  }
  checked = true
  applyVerified(parsed.payload, true)
  notify()
  return true
}

export function deactivatePro(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing stored.
  }
  checked = true
  active = false
  film = false
  notify()
}

/** @internal */
export function resetProForTests(): void {
  active = false
  film = false
  checked = false
  listeners.clear()
}

/* ------------------------------------------------------------------ limits */

/** What stops an AI denoise export from running as asked without Creator. */
export type DenoiseLimit = 'creator'

/**
 * The denoise settings an export really uses. Exporting with noise reduction is
 * Creator: without a key the export has none (the dialog asks for Creator before
 * that). Anyone can still try it on the photo in the editor.
 */
export function denoiseForExport(
  options: { denoise: number; maxEdge: number },
  pro: boolean,
): { denoise: number; maxEdge: number; limited: DenoiseLimit[] } {
  if (options.denoise <= 0) return { denoise: 0, maxEdge: options.maxEdge, limited: [] }
  if (pro) return { denoise: Math.min(1, options.denoise), maxEdge: options.maxEdge, limited: [] }
  return { denoise: 0, maxEdge: options.maxEdge, limited: ['creator'] }
}

/** What stops an AI upscale from running as asked without Creator. */
export type UpscaleLimit = 'upscale4' | 'upscaleBatch'

/** Without Creator, AI upscale goes up to this factor. */
export const FREE_UPSCALE = 2

/**
 * The AI upscale an export really uses. Without Creator: at most 2×, and one
 * photo at a time (a batch exports without upscaling; the dialog says so first).
 */
export function upscaleForExport(
  upscale: 1 | 2 | 4,
  pro: boolean,
  photos: number,
): { upscale: 1 | 2 | 4; limited: UpscaleLimit[] } {
  if (upscale === 1 || pro) return { upscale, limited: [] }
  if (photos > 1) return { upscale: 1, limited: ['upscaleBatch'] }
  if (upscale > FREE_UPSCALE) return { upscale: FREE_UPSCALE, limited: ['upscale4'] }
  return { upscale, limited: [] }
}
