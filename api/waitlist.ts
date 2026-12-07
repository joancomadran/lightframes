import { handleWaitlist } from '../src/server/waitlist'

/**
 * Vercel Function for the Creator waitlist.
 * The site stays static (`build.format: 'file'`). The Astro Vercel adapter is not
 * used because it rewrites that format to `directory`.
 * Env: RESEND_API_KEY, RESEND_SEGMENT_ID.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleWaitlist(request)
  },
}
