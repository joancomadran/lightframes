# Lightframes Pro

A one-time unlock, checked on the device. No account, no server call, nothing about the buyer in the key.

## What Pro unlocks

AI noise reduction (`src/lib/denoise.ts`, SCUNet). Without Pro it works on one photo at a time, exports at most
2048 px on the long edge, at the standard strength. With Pro: full size, whole batches, and the strength slider.
The rule is `denoiseForExport` in `src/lib/pro.ts`; the export dialog shows the same limits.

## Keys

A key is `LF-PRO-<payload>.<signature>`, base64url. The payload is `{ v: 1, p: 'pro', i: <random id>, t: <day> }`,
signed with Ed25519. The browser checks it against `PRO_PUBLIC_KEY` in `src/lib/pro.ts` with WebCrypto and keeps it
in localStorage (`lightframes-pro-key`).

```sh
node scripts/pro-key.mjs issue /path/to/private.pem   # prints one key
node scripts/pro-key.mjs keygen /path/to/new.pem      # new pair: update PRO_PUBLIC_KEY, old keys stop working
```

The private key is never committed. Keep it in a password manager; the shop's webhook will read it from a Vercel
environment variable.

The code is open source, so this is not DRM: it keeps paying easy, not impossible to get around.

## Not done yet

Selling: a merchant of record (for EU VAT) whose webhook calls a Vercel Function that issues a key and emails it.
Until then the Pro dialog says Pro is not on sale and links to /creator. `pro_unlock_clicked` (by limit) and
`pro_activated` show demand on /stats.
