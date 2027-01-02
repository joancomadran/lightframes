import type { Lang } from './i18n'

/**
 * Polar product for the Film Pack, 9 EUR once.
 * TODO: paste the Polar product id here after the product is created.
 * The webhook also reads POLAR_FILM_PACK_PRODUCT_ID.
 */
export const FILM_PACK_PRODUCT_ID = ''

/**
 * Hosted Polar checkout for the Film Pack.
 * TODO: paste the Polar checkout link here after the product is created.
 * Set the success URL to include checkout_id={CHECKOUT_ID} so this browser can unlock.
 * Until then the editor offer still shows the price and key entry.
 */
export const FILM_PACK_CHECKOUT_URL = ''

export const FILM_PACK_PRICE = '9 €'

export function filmPackCheckoutUrl(lang: Lang): string | null {
  if (!FILM_PACK_CHECKOUT_URL) return null
  const url = new URL(FILM_PACK_CHECKOUT_URL)
  url.searchParams.set('theme', 'dark')
  if (lang === 'es') url.searchParams.set('locale', 'es')
  return url.toString()
}
