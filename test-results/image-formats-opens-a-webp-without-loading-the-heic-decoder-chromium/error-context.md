# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: image-formats.spec.ts >> opens a webp without loading the heic decoder
- Location: e2e/image-formats.spec.ts:29:1

# Error details

```
Error: ENOENT: no such file or directory, open '/opt/cursor/artifacts/editor-format-hints.png'
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - heading "Lightframes photo editor" [level=1] [ref=e2]
  - generic [ref=e5]:
    - banner [ref=e6]:
      - generic [ref=e7]:
        - paragraph [ref=e9]: Lightframes
        - tablist "Mode" [ref=e10]:
          - tab "Edit" [selected] [ref=e11] [cursor=pointer]
          - tab "Collage" [ref=e18] [cursor=pointer]
      - generic [ref=e24]:
        - button "Open" [ref=e25] [cursor=pointer]
        - generic [ref=e27]:
          - button "Undo" [disabled] [ref=e28]
          - button "Redo" [disabled] [ref=e32]
        - generic [ref=e36]:
          - button "Copy edits" [disabled] [ref=e37]
          - button "Paste edits" [disabled] [ref=e41]
        - button "Export" [disabled] [ref=e45]
        - button "Keyboard shortcuts" [ref=e46] [cursor=pointer]
      - status [ref=e50]:
        - generic [ref=e51]: Open images to begin
    - generic [ref=e52]:
      - complementary "Filmstrip" [ref=e53]:
        - generic [ref=e54]:
          - generic [ref=e55]: Filmstrip
          - button "Folder" [ref=e57] [cursor=pointer]
        - list [ref=e58]:
          - listitem [ref=e59]:
            - button "Add photos" [ref=e60] [cursor=pointer]
        - complementary "Sponsored" [ref=e65]:
          - link "Ad SanDisk Extreme PRO Amazon ↗" [ref=e66] [cursor=pointer]:
            - /url: https://www.amazon.es/s?k=SanDisk+Extreme+PRO+SDXC+128GB&tag=devcoma-21
            - generic [ref=e67]: Ad
            - img [aria-hidden] [ref=e69]:
              - generic [ref=e78]: 128GB
              - generic [ref=e79]: PRO · V30
            - generic [ref=e80]:
              - generic [ref=e81]: SanDisk Extreme PRO
              - generic [ref=e82]: Amazon ↗
      - main [ref=e83]:
        - generic [ref=e84]:
          - generic [ref=e85]: Lightframes
          - heading "The open-source photo editor that stays on your device" [level=1] [ref=e97]
          - paragraph [ref=e98]: Free and open source. Custom presets and copy/paste edits, right in the browser. Your photos are never uploaded — no account needed.
          - list [ref=e99]:
            - listitem [ref=e100]: JPEG, PNG, WebP, HEIC & RAW
            - listitem [ref=e101]: Presets, XMP & .cube LUTs
            - listitem [ref=e102]: Batch edit & export
          - generic [ref=e103]:
            - button "Open photos" [ref=e104] [cursor=pointer]
            - button "Try sample photos" [ref=e105] [cursor=pointer]
            - button "Watch demo" [ref=e106] [cursor=pointer]: ▶ Watch demo
          - paragraph [ref=e107]: or drop photos or a folder anywhere on this page
          - list "Sample photos" [ref=e108]:
            - listitem [ref=e109]:
              - button "Open sample photo Pagoda" [ref=e110] [cursor=pointer]:
                - generic [ref=e111]: Pagoda
            - listitem [ref=e112]:
              - button "Open sample photo Twelve Apostles" [ref=e113] [cursor=pointer]:
                - generic [ref=e114]: Twelve Apostles
            - listitem [ref=e115]:
              - button "Open sample photo Opera House" [ref=e116] [cursor=pointer]:
                - generic [ref=e117]: Opera House
          - paragraph [ref=e118]:
            - button "Nothing uploaded" [ref=e120] [cursor=pointer]
            - link "Star on GitHub" [ref=e125] [cursor=pointer]:
              - /url: https://github.com/joancomadran/lightframes
            - link "Buy me a coffee" [ref=e130] [cursor=pointer]:
              - /url: https://buymeacoffee.com/devcoma
            - button "Recommended gear" [ref=e135] [cursor=pointer]
      - complementary "Editor panels" [ref=e136]:
        - tablist "Panels" [ref=e137]:
          - tab "Adjust" [selected] [ref=e138] [cursor=pointer]
          - tab "Color" [ref=e143] [cursor=pointer]
          - tab "Effects" [ref=e147] [cursor=pointer]
          - tab "Curve" [ref=e152] [cursor=pointer]
          - tab "Crop" [ref=e157] [cursor=pointer]
          - tab "Retouch" [ref=e161] [cursor=pointer]
          - tab "Liquify" [ref=e168] [cursor=pointer]
          - tab "Local" [ref=e175] [cursor=pointer]
          - tab "Presets" [ref=e180] [cursor=pointer]
        - generic [ref=e186]:
          - region "Histogram" [ref=e187]:
            - generic [ref=e188]:
              - generic "Pixels clipped to black": ◀ 0.0%
              - generic "Pixels clipped to white": 0.0% ▶
              - button "Clipping" [ref=e190] [cursor=pointer]
          - region "Adjustments" [ref=e191]:
            - generic [ref=e192]:
              - generic [ref=e193]:
                - heading "Light" [level=3] [ref=e194]
                - generic [ref=e195]:
                  - button "Auto" [disabled] [ref=e196]
                  - button "Reset all" [disabled] [ref=e197]
              - generic [ref=e198]:
                - generic [ref=e199]: Exposure
                - slider "Exposure 0.00" [disabled] [ref=e200]: "0"
                - button "0.00" [disabled] [ref=e201]
              - generic [ref=e202]:
                - generic [ref=e203]: Contrast
                - slider "Contrast 0" [disabled] [ref=e204]: "0"
                - button "0" [disabled] [ref=e205]
              - generic [ref=e206]:
                - generic [ref=e207]: Highlights
                - slider "Highlights 0" [disabled] [ref=e208]: "0"
                - button "0" [disabled] [ref=e209]
              - generic [ref=e210]:
                - generic [ref=e211]: Shadows
                - slider "Shadows 0" [disabled] [ref=e212]: "0"
                - button "0" [disabled] [ref=e213]
              - generic [ref=e214]:
                - generic [ref=e215]: Whites
                - slider "Whites 0" [disabled] [ref=e216]: "0"
                - button "0" [disabled] [ref=e217]
              - generic [ref=e218]:
                - generic [ref=e219]: Blacks
                - slider "Blacks 0" [disabled] [ref=e220]: "0"
                - button "0" [disabled] [ref=e221]
            - generic [ref=e222]:
              - generic [ref=e223]:
                - heading "Color" [level=3] [ref=e224]
                - generic [ref=e225]:
                  - button "White balance picker" [disabled] [ref=e226]
                  - button "Auto" [disabled] [ref=e230]
              - generic [ref=e231]:
                - generic [ref=e232]: Temperature
                - slider "Temperature 0" [disabled] [ref=e233]: "0"
                - button "0" [disabled] [ref=e234]
              - generic [ref=e235]:
                - generic [ref=e236]: Tint
                - slider "Tint 0" [disabled] [ref=e237]: "0"
                - button "0" [disabled] [ref=e238]
              - generic [ref=e239]:
                - generic [ref=e240]: Vibrance
                - slider "Vibrance 0" [disabled] [ref=e241]: "0"
                - button "0" [disabled] [ref=e242]
              - generic [ref=e243]:
                - generic [ref=e244]: Saturation
                - slider "Saturation 0" [disabled] [ref=e245]: "0"
                - button "0" [disabled] [ref=e246]
            - generic [ref=e247]:
              - heading "Presence" [level=3] [ref=e249]
              - generic [ref=e250]:
                - generic [ref=e251]: Texture
                - slider "Texture 0" [disabled] [ref=e252]: "0"
                - button "0" [disabled] [ref=e253]
              - generic [ref=e254]:
                - generic [ref=e255]: Clarity
                - slider "Clarity 0" [disabled] [ref=e256]: "0"
                - button "0" [disabled] [ref=e257]
              - generic [ref=e258]:
                - generic [ref=e259]: Dehaze
                - slider "Dehaze 0" [disabled] [ref=e260]: "0"
                - button "0" [disabled] [ref=e261]
        - complementary "Sponsored" [ref=e262]:
          - link "Ad Samsung T7 portable SSD See on Amazon ↗" [ref=e263] [cursor=pointer]:
            - /url: https://www.amazon.es/s?k=Samsung+T7+SSD+port%C3%A1til+1TB&tag=devcoma-21
            - generic [ref=e264]: Ad
            - generic [ref=e272]:
              - generic [ref=e273]: Samsung T7 portable SSD
              - generic [ref=e274]: See on Amazon ↗
        - generic [ref=e275]:
          - link "Star on GitHub" [ref=e276] [cursor=pointer]:
            - /url: https://github.com/joancomadran/lightframes
          - link "Donate" [ref=e281] [cursor=pointer]:
            - /url: https://buymeacoffee.com/devcoma
    - status
```

# Test source

```ts
  1   | import { readFileSync } from 'node:fs'
  2   | import { dirname, join } from 'node:path'
  3   | import { fileURLToPath } from 'node:url'
  4   | import { expect, test, type Page } from '@playwright/test'
  5   | 
  6   | const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures')
  7   | const tinyHeic = [...readFileSync(join(fixtureDir, 'tiny.heic'))]
  8   | const tinyHeif = [...readFileSync(join(fixtureDir, 'tiny.heif'))]
  9   | 
  10  | function installPicker(page: Page) {
  11  |   return page.addInitScript(() => {
  12  |     Object.defineProperty(window, 'showOpenFilePicker', {
  13  |       configurable: true,
  14  |       value: async () => {
  15  |         const files = (window as Window & { __lightframesFiles?: File[] }).__lightframesFiles ?? []
  16  |         return files.map((file) => ({ getFile: async () => file }))
  17  |       },
  18  |     })
  19  |   })
  20  | }
  21  | 
  22  | async function queueFiles(page: Page, files: { name: string; type: string; bytes: number[] }[]) {
  23  |   await page.evaluate((incoming) => {
  24  |     const list = incoming.map((item) => new File([new Uint8Array(item.bytes)], item.name, { type: item.type }))
  25  |     ;(window as Window & { __lightframesFiles?: File[] }).__lightframesFiles = list
  26  |   }, files)
  27  | }
  28  | 
  29  | test('opens a webp without loading the heic decoder', async ({ page }) => {
  30  |   const decoderScripts: string[] = []
  31  |   const pending: Promise<void>[] = []
  32  |   page.on('response', (response) => {
  33  |     if (response.request().resourceType() !== 'script') return
  34  |     pending.push(
  35  |       response
  36  |         .text()
  37  |         .then((body) => {
  38  |           if (body.includes('HEIF image not found')) decoderScripts.push(response.url())
  39  |         })
  40  |         .catch(() => undefined),
  41  |     )
  42  |   })
  43  | 
  44  |   await installPicker(page)
  45  |   await page.goto('/editor')
  46  |   await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
  47  |   await expect(page.getByRole('button', { name: 'Open', exact: true })).toHaveAttribute(
  48  |     'title',
  49  |     'Open JPEG, PNG, WebP, HEIC or RAW. Hold Option/Alt to open a folder.',
  50  |   )
  51  |   // The format chips are desktop-only; phones keep the same list on the Open button.
  52  |   if (test.info().project.name === 'chromium') {
  53  |     await expect(page.getByText('JPEG, PNG, WebP, HEIC & RAW')).toBeVisible()
> 54  |     await page.screenshot({ path: '/opt/cursor/artifacts/editor-format-hints.png' })
      |     ^ Error: ENOENT: no such file or directory, open '/opt/cursor/artifacts/editor-format-hints.png'
  55  |   }
  56  |   await Promise.all(pending)
  57  |   expect(decoderScripts).toEqual([])
  58  | 
  59  |   await page.evaluate(async () => {
  60  |     const canvas = document.createElement('canvas')
  61  |     canvas.width = 48
  62  |     canvas.height = 32
  63  |     const ctx = canvas.getContext('2d')
  64  |     if (!ctx) throw new Error('no canvas')
  65  |     ctx.fillStyle = '#234'
  66  |     ctx.fillRect(0, 0, 48, 32)
  67  |     const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9))
  68  |     if (!blob) throw new Error('webp encode failed')
  69  |     ;(window as Window & { __lightframesFiles?: File[] }).__lightframesFiles = [
  70  |       new File([blob], 'frame.webp', { type: 'image/webp' }),
  71  |     ]
  72  |   })
  73  |   await page.getByRole('button', { name: 'Open', exact: true }).click()
  74  |   await expect(page.locator('.toolbar__status')).toHaveText('Loaded 1 image')
  75  |   await expect(page.locator('canvas[aria-label="frame.webp"]')).toBeVisible()
  76  |   await Promise.all(pending)
  77  |   expect(decoderScripts).toEqual([])
  78  |   if (test.info().project.name === 'chromium') {
  79  |     await page.screenshot({ path: '/opt/cursor/artifacts/webp-opened.png' })
  80  |   }
  81  | })
  82  | 
  83  | test('decodes heic and heif in one batch and reports a corrupt file', async ({ page }) => {
  84  |   test.setTimeout(90_000)
  85  |   const decoderScripts: string[] = []
  86  |   const pending: Promise<void>[] = []
  87  |   page.on('response', (response) => {
  88  |     if (response.request().resourceType() !== 'script') return
  89  |     pending.push(
  90  |       response
  91  |         .text()
  92  |         .then((body) => {
  93  |           if (body.includes('HEIF image not found')) decoderScripts.push(response.url())
  94  |         })
  95  |         .catch(() => undefined),
  96  |     )
  97  |   })
  98  | 
  99  |   await installPicker(page)
  100 |   await page.goto('/editor')
  101 |   await queueFiles(page, [
  102 |     { name: 'IMG_1234.heic', type: 'image/heic', bytes: tinyHeic },
  103 |     { name: 'IMG_5678.heif', type: 'image/heif', bytes: tinyHeif },
  104 |   ])
  105 |   await page.getByRole('button', { name: 'Open', exact: true }).click()
  106 |   await expect(page.locator('.toolbar__status')).toHaveText('Loaded 2 images', { timeout: 60_000 })
  107 |   await expect(page.locator('canvas[aria-label="IMG_1234.heic"]')).toBeVisible()
  108 |   await Promise.all(pending)
  109 |   expect(decoderScripts.length).toBeGreaterThan(0)
  110 |   if (test.info().project.name === 'chromium') {
  111 |     await page.screenshot({ path: '/opt/cursor/artifacts/heic-opened.png' })
  112 |   }
  113 | 
  114 |   await queueFiles(page, [{ name: 'broken.heic', type: 'image/heic', bytes: [0, 1, 2, 3, 4] }])
  115 |   await page.getByRole('button', { name: 'Open', exact: true }).click()
  116 |   await expect(page.locator('.toolbar__status')).toHaveText('Could not open 1 image', { timeout: 30_000 })
  117 |   await expect(page.locator('.toast__message')).toHaveText(
  118 |     'Could not decode broken.heic. The HEIC file may be corrupted.',
  119 |   )
  120 | })
  121 | 
```