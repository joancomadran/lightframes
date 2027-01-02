import type { Lang } from './i18n'

/**
 * Polar product for the Film Pack, 9 EUR once.
 * The webhook also reads POLAR_FILM_PACK_PRODUCT_ID, and falls back to this id.
 */
export const FILM_PACK_PRODUCT_ID = 'b6039acc-15f2-47c4-9fba-9042f5d9c085'

/**
 * Hosted Polar checkout for the Film Pack.
 * Polar success URL: https://www.lightframes.si/editor?checkout=success&checkout_id={CHECKOUT_ID}&product=film
 */
export const FILM_PACK_CHECKOUT_URL =
  'https://buy.polar.sh/polar_cl_xuKFdzHDAiiHiLXI7KrmstOPkdT8WCiInEQfv1WTzF9'

export const FILM_PACK_PRICE = '9 €'

const CHECKOUT_LANG_KEY = 'lightframes-film-checkout-lang'

export function filmPackCheckoutUrl(lang: Lang): string | null {
  if (!FILM_PACK_CHECKOUT_URL) return null
  const url = new URL(FILM_PACK_CHECKOUT_URL)
  url.searchParams.set('theme', 'dark')
  if (lang === 'es') url.searchParams.set('locale', 'es')
  return url.toString()
}

/** Remember the editor language so a Polar return to /editor can reopen /es/editor. */
export function rememberFilmCheckoutLang(lang: Lang): void {
  try {
    sessionStorage.setItem(CHECKOUT_LANG_KEY, lang)
  } catch {
    // The return URL still unlocks on /editor if storage is blocked.
  }
}

export function filmCheckoutReturnPath(pathname: string, search: string): string | null {
  if (pathname !== '/editor' && pathname !== '/editor/') return null
  const params = new URLSearchParams(search)
  if (params.get('checkout') !== 'success' || params.get('product') !== 'film') return null
  let lang = ''
  try {
    lang = sessionStorage.getItem(CHECKOUT_LANG_KEY) ?? ''
  } catch {
    lang = ''
  }
  if (lang !== 'es') return null
  return `/es/editor${search}`
}
