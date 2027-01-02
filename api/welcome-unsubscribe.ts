// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handleWelcomeUnsubscribe } from './_lib/subscribe.js'

/** Vercel Function: unsubscribe from the welcome sequence and cancel remaining scheduled emails. */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleWelcomeUnsubscribe(request)
  },
}
