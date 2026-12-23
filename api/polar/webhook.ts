// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handlePolarWebhook } from '../_lib/polarWebhook.js'

/**
 * Vercel Function for Polar webhooks.
 * Env: POLAR_WEBHOOK_SECRET, PRO_PRIVATE_KEY, RESEND_API_KEY, and optionally POLAR_PRODUCT_ID.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handlePolarWebhook(request)
  },
}
