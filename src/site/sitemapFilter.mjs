/** Pages that belong in the public sitemap. /lab/ pages and the private /stats page stay noindex. */
export function includeInSitemap(page) {
  return !/\/404$/.test(page) && !/\/api\//.test(page) && !/\/lab\//.test(page) && !/\/stats$/.test(page)
}
