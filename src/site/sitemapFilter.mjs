/** Pages that belong in the public sitemap. The Creator waitlist, /lab/ pages and the private /stats page are noindex. */
export function includeInSitemap(page) {
  return !/\/404$/.test(page) && !/\/creator$/.test(page) && !/\/api\//.test(page) && !/\/lab\//.test(page) && !/\/stats$/.test(page)
}
