/** Amazon.es Associates tag. Swap for a dedicated tracking ID (e.g. lightframes-21) to split stats per site. */
export const AMAZON_TAG = 'devcoma-21'

/** Disclosure text required by the Amazon.es Associates operating agreement. */
export const AMAZON_DISCLOSURE =
  'Como Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.'

export type GearItem = {
  title: string
  detail: string
  /** Amazon.es search query, or a product path such as "dp/B0XXXXXXX" once a specific pick is chosen. */
  query?: string
  path?: string
}

export type GearGroup = {
  title: string
  items: GearItem[]
}

export const GEAR: GearGroup[] = [
  {
    title: 'Storage & backup',
    items: [
      { title: 'Fast SD cards', detail: 'V30 / UHS-II for RAW bursts', query: 'tarjeta SD V30 128GB' },
      { title: 'Portable SSD', detail: 'Back up a shoot on the go', query: 'SSD externo portátil 1TB' },
      { title: 'USB-C card reader', detail: 'Import straight to laptop or phone', query: 'lector tarjetas SD USB-C' },
    ],
  },
  {
    title: 'Editing',
    items: [
      { title: 'Monitor calibrator', detail: 'Colours that match the print', query: 'calibrador de monitor' },
      { title: 'Photo printer', detail: 'Print your favourite edits', query: 'impresora fotográfica' },
    ],
  },
  {
    title: 'Shooting',
    items: [
      { title: '50mm f/1.8 prime', detail: 'The classic first lens', query: 'objetivo 50mm f1.8' },
      { title: 'Travel tripod', detail: 'Long exposures & night shots', query: 'trípode de viaje cámara' },
      { title: 'Sensor cleaning kit', detail: 'Fewer spots to retouch', query: 'kit limpieza sensor cámara' },
    ],
  },
]

export function amazonUrl(item: GearItem): string {
  const url = item.path
    ? new URL(item.path, 'https://www.amazon.es/')
    : new URL(`https://www.amazon.es/s?k=${encodeURIComponent(item.query ?? item.title)}`)
  url.searchParams.set('tag', AMAZON_TAG)
  return url.toString()
}

export type SlotAd = GearItem & {
  /** Drawn product illustration, used until `image` is set. */
  art: 'ssd' | 'sd' | 'reader' | 'lens' | 'tripod' | 'calibrator' | 'bag'
  /** Official product image URL (e.g. from the Amazon PA-API). Amazon images may not be self-hosted. */
  image?: string
  cta: string
}

/** The "your ad could appear here" card. Its copy is localised in editorCopy, so it carries no text. */
export type HouseAd = { house: true }

export type SlotEntry = SlotAd | HouseAd

export function isHouseAd(entry: SlotEntry): entry is HouseAd {
  return 'house' in entry
}

/** Where advertisers get in touch: a DM to this X account. */
export const AD_CONTACT_X_HANDLE = 'dev_coma'

/**
 * Opens the X profile, where the Message button starts the DM. To open the DM composer directly,
 * switch to `https://x.com/messages/compose?recipient_id=<numeric account id>` — X only accepts the numeric id there.
 */
export const AD_CONTACT_URL = `https://x.com/${AD_CONTACT_X_HANDLE}`

/** How long each ad stays up before the slot moves to the next one. */
export const AD_ROTATE_MS = 20_000

type Pick = Omit<SlotAd, 'cta'> & {
  /** Title for the 200px filmstrip banner, where the full one would wrap. */
  short: string
}

const PICKS: Pick[] = [
  {
    title: 'Samsung T7 portable SSD',
    short: 'Samsung T7 SSD',
    detail: 'Back up every shoot. 1 TB, pocket-sized.',
    query: 'Samsung T7 SSD portátil 1TB',
    art: 'ssd',
  },
  {
    title: 'SanDisk Extreme PRO',
    short: 'SanDisk Extreme PRO',
    detail: 'Fast SD cards for RAW bursts.',
    query: 'SanDisk Extreme PRO SDXC 128GB',
    art: 'sd',
  },
  {
    title: 'USB-C card reader',
    short: 'USB-C card reader',
    detail: 'Import straight to your laptop or phone.',
    query: 'lector tarjetas SD USB-C UHS-II',
    art: 'reader',
  },
  {
    title: '50mm f/1.8 prime lens',
    short: '50mm f/1.8 prime',
    detail: 'The classic first lens. Sharp, bright, light.',
    query: 'objetivo 50mm f1.8',
    art: 'lens',
  },
  {
    title: 'Travel tripod',
    short: 'Travel tripod',
    detail: 'Long exposures and night shots, anywhere.',
    query: 'trípode de viaje cámara',
    art: 'tripod',
  },
  {
    title: 'Monitor calibrator',
    short: 'Monitor calibrator',
    detail: 'Colours on screen that match the print.',
    query: 'calibrador de monitor',
    art: 'calibrator',
  },
  {
    title: 'Camera backpack',
    short: 'Camera backpack',
    detail: 'Carry body, lenses and laptop in one bag.',
    query: 'mochila cámara fotografía',
    art: 'bag',
  },
]

const HOUSE: HouseAd = { house: true }

/**
 * The rotation each reserved ad slot cycles through, keyed by AdSlot id. The filmstrip starts
 * half a rotation away from the sidebar so the two never show the same pick at once.
 */
export const SLOT_ADS: Record<string, { entries: SlotEntry[]; offset: number }> = {
  sidebar: {
    entries: [...PICKS.map(({ short: _short, ...pick }) => ({ ...pick, cta: 'See on Amazon' })), HOUSE],
    offset: 0,
  },
  filmstrip: {
    entries: [...PICKS.map(({ short, ...pick }) => ({ ...pick, title: short, cta: 'Amazon' })), HOUSE],
    offset: 4,
  },
}

/** Which entry a slot shows at a given rotation step. `seed` is random per page load. */
export function adIndex(seed: number, offset: number, step: number, count: number): number {
  if (count <= 0) return 0
  return (((seed + offset + step) % count) + count) % count
}
