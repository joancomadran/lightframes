# Lightframes Creator (named Pro in the code)

A one-time unlock, checked on the device. No account, no server call, nothing about the buyer in the key.
Users see it as Creator, one payment of 29 EUR (the /creator page). The code, the storage key and the analytics
events keep the first name, Pro (`pro.ts`, `usePro`, `pro_unlock_clicked`, `pro_activated`), so the stats stay
continuous.

## What Creator unlocks

- **AI upscale 4×** (`src/lib/upscale.ts`). Free goes up to 2× (`FREE_UPSCALE`).
- **AI on batches.** With more than one photo selected, free exports run no AI upscale and no AI noise
  reduction; Creator runs both on every photo.
- **AI noise reduction** (`src/lib/denoise.ts`, SCUNet) at full size and with the strength slider. Free: one
  photo at a time, at most 2048 px on the long edge, at the standard strength.

The rules are `upscaleForExport` and `denoiseForExport` in `src/lib/pro.ts`; the export dialog shows the same
limits, with a Creator badge (`ProBadge`) on each locked option. The editor has no ads: where they were, a Creator
card (`CreatorPromo`) links to /creator and disappears once a key is active.

- **Extra collage layouts** (`CREATOR_LAYOUTS` in `src/lib/collage.ts`): golden ratio, golden spiral, staggered,
  film strip, spotlight and hero, for 2 to 9 photos. The free layouts stay free. Without a key the picker marks
  them in gold and a click opens the Creator dialog instead of applying them.
- **All current and future preset packs.** A Creator key unlocks every paid pack id (`hasPack` in `src/lib/pro.ts`).
  A pack key unlocks only that pack. Keys are stored together (`lightframes-licenses`); a Film Pack key never
  replaces a stored Creator key. The old single slot `lightframes-pro-key` is migrated on load.
- **Export a look as a LUT or preset.** From the current photo or a saved preset, Creator writes a 33³ `.cube`
  (global colour and tone only) and a Lightroom `.xmp` for the sliders the importer maps. Local masks, retouch,
  crop, clarity, grain and vignette are not in the LUT.
- **Logo watermark.** A PNG or SVG stays in IndexedDB on this device. Position (9-grid), size, opacity and
  margin apply on single export, batch export and Instagram carousel export, with a live preview. The free
  text watermark is unchanged.

Planned (listed on /creator, not built): brand kit colours and export templates, advanced carousel templates,
and a backup file for presets, templates and the brand kit.

Pending decision: bigger, higher-quality AI models downloaded only with Creator.

## Keys

A key is `LF-CREATOR-<payload>.<signature>`, base64url. Keys with the first prefix, `LF-PRO-`, still verify. Film Pack keys use `LF-FILM-` and payload `p: 'film'`. Welcome pack keys use `LF-WELCOME-` and payload `p: 'welcome'`. Creator keys (`p: 'pro'`) unlock Creator and every pack. The payload is `{ v: 1, p: 'pro' | 'film' | 'welcome', i: <random id>, t: <day> }`,
signed with Ed25519. The browser checks it against `PRO_PUBLIC_KEY` in `src/lib/pro.ts` with WebCrypto and keeps every
verified key in localStorage (`lightframes-licenses`). The first single-key slot (`lightframes-pro-key`)
is still read once and migrated.

```sh
node scripts/pro-key.mjs issue /path/to/private.pem   # prints one key
node scripts/pro-key.mjs keygen /path/to/new.pem      # new pair: update PRO_PUBLIC_KEY, old keys stop working
```

The private key is never committed. Keep it in a password manager. Polar's webhook reads it from the Vercel
environment variable `PRO_PRIVATE_KEY` and emails the key through Resend.

The code is open source, so this is not DRM: it keeps paying easy, not impossible to get around.

## Selling

Polar is the merchant of record. Checkout opens from `/creator` and `/es/creator`. `POST /api/polar/webhook`
verifies the Standard Webhooks signature, and on `order.paid` for the Creator product it signs a key and emails
it from `support@lightframes.si`. The buyer pastes the key on the Creator page or in the editor dialog.
`pro_unlock_clicked` (by limit) and `pro_activated` stay on /stats.
