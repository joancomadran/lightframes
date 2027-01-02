// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handleSubscribe } from './_lib/subscribe.js'

/**
 * Vercel Function: optional welcome signup.
 * Env: PRO_PRIVATE_KEY, RESEND_API_KEY, RESEND_WELCOME_SEGMENT_ID, POLAR_DISCOUNT_TOKEN.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleSubscribe(request)
  },
}
