/** Pages that belong in the public sitemap. The Creator waitlist is a noindex experiment. */
export function includeInSitemap(page) {
  return !/\/404$/.test(page) && !/\/creator$/.test(page) && !/\/api\//.test(page)
}
