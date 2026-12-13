/** Pages that belong in the public sitemap. The Creator waitlist and /lab/ pages are noindex experiments. */
export function includeInSitemap(page) {
  return !/\/404$/.test(page) && !/\/creator$/.test(page) && !/\/api\//.test(page) && !/\/lab\//.test(page)
}
