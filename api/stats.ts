// `.js` is required: package.json is `"type": "module"`, and Vercel runs the compiled file as Node ESM.
import { handleStats } from './_lib/stats.js'

/**
 * Vercel Function behind the private /stats page.
 * Env: STATS_KEY, VERCEL_ANALYTICS_TOKEN, and STATS_PROJECT_ID (or Vercel's VERCEL_PROJECT_ID); STATS_TEAM_ID for team projects.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    return handleStats(request)
  },
}
