// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handleRecoverKey } from './_lib/recoverKey.js'

/**
 * Vercel Function: email a recovered Creator or Film Pack key.
 * Env: POLAR_ACCESS_TOKEN, PRO_PRIVATE_KEY, RESEND_API_KEY.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleRecoverKey(request)
  },
}
