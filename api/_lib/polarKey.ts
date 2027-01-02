/**
 * After Polar checkout, return the signed key for that checkout so the browser
 * can unlock without pasting. The webhook still emails the same key.
 *
 * The browser sends only the checkout id. This function asks Polar whether that
 * checkout succeeded and which product it bought, then signs a key. No email,
 * name, or photo is read back to the client.
 */
import { issueCreatorKey, issueFilmPackKey } from './creatorKey.js'
import { createRateLimiter, originAllowed, rateKey } from './guard.js'
import { expectedFilmPackProductId, expectedProductId } from './polarWebhook.js'

const CHECKOUT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const POLAR_API = 'https://api.polar.sh'
const limiter = createRateLimiter(20, 60_000)

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>

export type PolarKeyDeps = {
  fetchImpl?: FetchImpl
  now?: () => number
  env?: Record<string, string | undefined>
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

export function checkoutIdFromRequest(request: Request): string {
  try {
    return new URL(request.url).searchParams.get('checkout_id')?.trim() ?? ''
  } catch {
    return ''
  }
}

async function polarGet(fetchImpl: FetchImpl, token: string, path: string): Promise<unknown> {
  const response = await fetchImpl(`${POLAR_API}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('polar')
  return response.json()
}

function paidOrderId(payload: unknown): string {
  const root = asRecord(payload)
  const items = Array.isArray(root?.items) ? root.items : []
  for (const item of items) {
    const row = asRecord(item)
    if (row?.status === 'paid' && typeof row.id === 'string' && row.id) return row.id
  }
  return ''
}

export async function handlePolarKey(request: Request, deps: PolarKeyDeps = {}): Promise<Response> {
  if (request.method !== 'GET') return json(405, { ok: false, error: 'method' })
  if (!originAllowed(request)) return json(403, { ok: false, error: 'origin' })

  const env = deps.env ?? process.env
  const token = env.POLAR_ACCESS_TOKEN?.trim() ?? ''
  const privateKey = env.PRO_PRIVATE_KEY ?? ''
  if (!token || !privateKey.trim()) return json(503, { ok: false, error: 'unavailable' })

  const checkoutId = checkoutIdFromRequest(request)
  if (!CHECKOUT_ID.test(checkoutId)) return json(400, { ok: false, error: 'invalid' })

  const now = deps.now?.() ?? Date.now()
  if (limiter.limited(rateKey(request), now)) return json(429, { ok: false, error: 'rate' })

  const fetchImpl = deps.fetchImpl ?? fetch
  let checkout: Record<string, unknown> | null
  try {
    checkout = asRecord(await polarGet(fetchImpl, token, `/v1/checkouts/${checkoutId}`))
  } catch {
    return json(502, { ok: false, error: 'failed' })
  }
  if (!checkout) return json(404, { ok: false, error: 'missing' })

  const status = typeof checkout.status === 'string' ? checkout.status : ''
  if (status === 'confirmed' || status === 'open') return json(202, { ok: false, error: 'pending' })
  if (status !== 'succeeded') return json(409, { ok: false, error: 'unpaid' })

  const productId = typeof checkout.product_id === 'string' ? checkout.product_id : ''
  const filmProductId = expectedFilmPackProductId(env)
  const kind = productId === expectedProductId(env) ? 'pro' : filmProductId && productId === filmProductId ? 'film' : null
  if (!kind) return json(403, { ok: false, error: 'product' })

  let orderId = ''
  try {
    const orders = await polarGet(
      fetchImpl,
      token,
      `/v1/orders/?checkout_id=${encodeURIComponent(checkoutId)}&status=paid&limit=1`,
    )
    orderId = paidOrderId(orders)
  } catch {
    orderId = ''
  }

  try {
    const issue = kind === 'film' ? issueFilmPackKey : issueCreatorKey
    const key = issue(privateKey, { now, orderId: orderId || checkoutId })
    return json(200, { ok: true, kind, key })
  } catch {
    return json(500, { ok: false, error: 'failed' })
  }
}

/** @internal */
export function resetPolarKeyForTests(): void {
  limiter.reset()
}
