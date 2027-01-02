// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handlePolarKey } from '../_lib/polarKey.js'

/**
 * Vercel Function: signed Creator or Film Pack key for a succeeded Polar checkout.
 * Env: POLAR_ACCESS_TOKEN, PRO_PRIVATE_KEY, and optionally POLAR_PRODUCT_ID / POLAR_FILM_PACK_PRODUCT_ID.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handlePolarKey(request)
  },
}
