// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handleFeedback } from './_lib/feedback.js'

/**
 * Vercel Function for the editor's "What's missing?" answers.
 * Env: RESEND_API_KEY, FEEDBACK_TO, and optionally FEEDBACK_FROM.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleFeedback(request)
  },
}
