import { trackProActivated } from './analytics'
import { activateLicense, type LicenseKind } from './pro'

const CHECKOUT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const POLAR_ORIGINS = new Set(['https://polar.sh', 'https://sandbox.polar.sh'])

export function checkoutIdFromSearch(search: string): string {
  try {
    const params = new URLSearchParams(search)
    if (params.get('checkout') !== 'success') return ''
    const id = params.get('checkout_id')?.trim() ?? ''
    return CHECKOUT_ID.test(id) ? id : ''
  } catch {
    return ''
  }
}

export function checkoutIdFromSuccessUrl(successUrl: string): string {
  try {
    const url = new URL(successUrl, 'https://www.lightframes.si')
    const id = url.searchParams.get('checkout_id')?.trim() ?? ''
    return CHECKOUT_ID.test(id) ? id : ''
  } catch {
    return ''
  }
}

async function fetchCheckoutKey(checkoutId: string): Promise<string | null> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const response = await fetch(`/api/polar/key?checkout_id=${encodeURIComponent(checkoutId)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
    if (response.status === 202) {
      await new Promise((resolve) => window.setTimeout(resolve, 700))
      continue
    }
    if (!response.ok) return null
    const body = (await response.json()) as { ok?: boolean; key?: unknown }
    return body.ok && typeof body.key === 'string' ? body.key : null
  }
  return null
}

/** Fetch the signed key for a paid checkout and store it in this browser. */
export async function activateCheckout(checkoutId: string): Promise<LicenseKind | null> {
  if (!CHECKOUT_ID.test(checkoutId)) return null
  try {
    const key = await fetchCheckoutKey(checkoutId)
    if (!key) return null
    const kind = await activateLicense(key)
    if (kind) {
      try {
        trackProActivated()
      } catch {
        // Activation still stands if analytics throws.
      }
    }
    return kind
  } catch {
    return null
  }
}

let listening = false

/** Unlock from Polar's embed success message, or from a checkout return URL. */
export function listenForCheckoutActivation(
  onActivated?: (kind: LicenseKind) => void,
  onFailed?: () => void,
): void {
  if (listening || typeof window === 'undefined') return
  listening = true

  const finish = (checkoutId: string) => {
    if (!checkoutId) return
    void activateCheckout(checkoutId).then((kind) => {
      if (kind) onActivated?.(kind)
      else onFailed?.()
    })
  }

  window.addEventListener('message', (event) => {
    if (!POLAR_ORIGINS.has(event.origin)) return
    const data = event.data as { type?: unknown; event?: unknown; successURL?: unknown } | null
    if (!data || data.type !== 'POLAR_CHECKOUT' || data.event !== 'success') return
    if (typeof data.successURL !== 'string') return
    finish(checkoutIdFromSuccessUrl(data.successURL))
  })

  finish(checkoutIdFromSearch(window.location.search))
}
