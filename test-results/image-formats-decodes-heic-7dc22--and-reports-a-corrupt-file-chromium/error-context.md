# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: image-formats.spec.ts >> decodes heic and heif in one batch and reports a corrupt file
- Location: e2e/image-formats.spec.ts:83:1

# Error details

```
Error: ENOENT: no such file or directory, open '/opt/cursor/artifacts/heic-opened.png'
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - heading "Lightframes photo editor" [level=1] [ref=e2]
  - generic [ref=e5]:
    - banner [ref=e6]:
      - generic [ref=e7]:
        - paragraph [ref=e9]: Lightframes
        - tablist "Mode" [ref=e10]:
          - tab "Edit" [selected] [ref=e11] [cursor=pointer]
          - tab "Collage" [ref=e18] [cursor=pointer]
      - generic [ref=e24]:
        - button "Open" [active] [ref=e25] [cursor=pointer]
        - generic [ref=e27]:
          - button "Undo" [disabled] [ref=e28]
          - button "Redo" [disabled] [ref=e32]
        - generic [ref=e36]:
          - button "Copy edits" [ref=e37] [cursor=pointer]
          - button "Paste edits" [disabled] [ref=e41]
        - button "Export" [ref=e45] [cursor=pointer]
        - button "Keyboard shortcuts" [ref=e46] [cursor=pointer]
      - status [ref=e50]:
        - generic [ref=e51]: Loaded 2 images
    - generic [ref=e52]:
      - complementary "Filmstrip" [ref=e53]:
        - generic [ref=e54]:
          - generic [ref=e55]: Filmstrip
          - button "Folder" [ref=e57] [cursor=pointer]
        - generic [ref=e58]:
          - combobox "Show photos" [ref=e59] [cursor=pointer]:
            - option "All photos" [selected]
            - option "Picks"
            - option "Unflagged"
            - option "Rejected"
            - option "★ 1+"
            - option "★ 2+"
            - option "★ 3+"
            - option "★ 4+"
            - option "★ 5"
          - generic [ref=e60]: 2/2
          - button "Show as grid" [ref=e61] [cursor=pointer]
          - button "Clear workspace" [ref=e67] [cursor=pointer]
        - list [ref=e70]:
          - listitem [ref=e71]:
            - button "IMG_1234.heic" [pressed] [ref=e72] [cursor=pointer]
          - listitem [ref=e76]:
            - button "IMG_5678.heif" [ref=e77] [cursor=pointer]
        - complementary "Sponsored" [ref=e81]:
          - link "Ad SanDisk Extreme PRO Amazon ↗" [ref=e82] [cursor=pointer]:
            - /url: https://www.amazon.es/s?k=SanDisk+Extreme+PRO+SDXC+128GB&tag=devcoma-21
            - generic [ref=e83]: Ad
            - img [aria-hidden] [ref=e85]:
              - generic [ref=e94]: 128GB
              - generic [ref=e95]: PRO · V30
            - generic [ref=e96]:
              - generic [ref=e97]: SanDisk Extreme PRO
              - generic [ref=e98]: Amazon ↗
      - main [ref=e99]:
        - generic [ref=e100]:
          - generic [ref=e102]:
            - generic "IMG_1234.heic"
          - toolbar "View and rotate" [ref=e103]:
            - button "Rotate left" [ref=e104] [cursor=pointer]
            - button "Rotate right" [ref=e108] [cursor=pointer]
            - button "Zoom out" [ref=e113] [cursor=pointer]: −
            - button "100%" [ref=e114] [cursor=pointer]
            - button "Zoom in" [ref=e115] [cursor=pointer]: +
            - button "Fit" [ref=e116] [cursor=pointer]
            - button "Before / after split" [ref=e118] [cursor=pointer]
            - button "Switch to white background" [ref=e122] [cursor=pointer]
            - button "Full screen" [ref=e124] [cursor=pointer]
            - button "Privacy" [ref=e129] [cursor=pointer]
      - complementary "Editor panels" [ref=e133]:
        - tablist "Panels" [ref=e134]:
          - tab "Adjust" [selected] [ref=e135] [cursor=pointer]
          - tab "Color" [ref=e140] [cursor=pointer]
          - tab "Effects" [ref=e144] [cursor=pointer]
          - tab "Curve" [ref=e149] [cursor=pointer]
          - tab "Crop" [ref=e154] [cursor=pointer]
          - tab "Retouch" [ref=e158] [cursor=pointer]
          - tab "Liquify" [ref=e165] [cursor=pointer]
          - tab "Local" [ref=e172] [cursor=pointer]
          - tab "Presets" [ref=e177] [cursor=pointer]
        - generic [ref=e183]:
          - region "Histogram" [ref=e184]:
            - generic [ref=e185]:
              - generic "Pixels clipped to black": ◀ 0.0%
              - generic "Pixels clipped to white": 0.0% ▶
              - button "Clipping" [ref=e187] [cursor=pointer]
          - region "Adjustments" [ref=e188]:
            - generic [ref=e189]:
              - generic [ref=e190]:
                - heading "Light" [level=3] [ref=e191]
                - generic [ref=e192]:
                  - button "Auto" [ref=e193] [cursor=pointer]
                  - button "Reset all" [ref=e194] [cursor=pointer]
              - generic [ref=e195]:
                - generic [ref=e196]: Exposure
                - slider "Exposure 0.00" [ref=e197] [cursor=pointer]: "0"
                - button "0.00" [ref=e198]
              - generic [ref=e199]:
                - generic [ref=e200]: Contrast
                - slider "Contrast 0" [ref=e201] [cursor=pointer]: "0"
                - button "0" [ref=e202]
              - generic [ref=e203]:
                - generic [ref=e204]: Highlights
                - slider "Highlights 0" [ref=e205] [cursor=pointer]: "0"
                - button "0" [ref=e206]
              - generic [ref=e207]:
                - generic [ref=e208]: Shadows
                - slider "Shadows 0" [ref=e209] [cursor=pointer]: "0"
                - button "0" [ref=e210]
              - generic [ref=e211]:
                - generic [ref=e212]: Whites
                - slider "Whites 0" [ref=e213] [cursor=pointer]: "0"
                - button "0" [ref=e214]
              - generic [ref=e215]:
                - generic [ref=e216]: Blacks
                - slider "Blacks 0" [ref=e217] [cursor=pointer]: "0"
                - button "0" [ref=e218]
            - generic [ref=e219]:
              - generic [ref=e220]:
                - heading "Color" [level=3] [ref=e221]
                - generic [ref=e222]:
                  - button "White balance picker" [ref=e223] [cursor=pointer]
                  - button "Auto" [ref=e227] [cursor=pointer]
              - generic [ref=e228]:
                - generic [ref=e229]: Temperature
                - slider "Temperature 0" [ref=e230] [cursor=pointer]: "0"
                - button "0" [ref=e231]
              - generic [ref=e232]:
                - generic [ref=e233]: Tint
                - slider "Tint 0" [ref=e234] [cursor=pointer]: "0"
                - button "0" [ref=e235]
              - generic [ref=e236]:
                - generic [ref=e237]: Vibrance
                - slider "Vibrance 0" [ref=e238] [cursor=pointer]: "0"
                - button "0" [ref=e239]
              - generic [ref=e240]:
                - generic [ref=e241]: Saturation
                - slider "Saturation 0" [ref=e242] [cursor=pointer]: "0"
                - button "0" [ref=e243]
            - generic [ref=e244]:
              - heading "Presence" [level=3] [ref=e246]
              - generic [ref=e247]:
                - generic [ref=e248]: Texture
                - slider "Texture 0" [ref=e249] [cursor=pointer]: "0"
                - button "0" [ref=e250]
              - generic [ref=e251]:
                - generic [ref=e252]: Clarity
                - slider "Clarity 0" [ref=e253] [cursor=pointer]: "0"
                - button "0" [ref=e254]
              - generic [ref=e255]:
                - generic [ref=e256]: Dehaze
                - slider "Dehaze 0" [ref=e257] [cursor=pointer]: "0"
                - button "0" [ref=e258]
        - complementary "Sponsored" [ref=e259]:
          - link "Ad Samsung T7 portable SSD See on Amazon ↗" [ref=e260] [cursor=pointer]:
            - /url: https://www.amazon.es/s?k=Samsung+T7+SSD+port%C3%A1til+1TB&tag=devcoma-21
            - generic [ref=e261]: Ad
            - generic [ref=e269]:
              - generic [ref=e270]: Samsung T7 portable SSD
              - generic [ref=e271]: See on Amazon ↗
        - generic [ref=e272]:
          - link "Star on GitHub" [ref=e273] [cursor=pointer]:
            - /url: https://github.com/joancomadran/lightframes
          - link "Donate" [ref=e278] [cursor=pointer]:
            - /url: https://buymeacoffee.com/devcoma
    - status
```

# Test source

```ts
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
  54  |     await page.screenshot({ path: '/opt/cursor/artifacts/editor-format-hints.png' })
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
> 111 |     await page.screenshot({ path: '/opt/cursor/artifacts/heic-opened.png' })
      |     ^ Error: ENOENT: no such file or directory, open '/opt/cursor/artifacts/heic-opened.png'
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