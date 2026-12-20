---
key: lightframes-vs-spectrum
slug: lightframes-vs-spectrum
title: "Lightframes vs Spectrum"
description: "Lightframes or Spectrum for RAW in the browser: .xmp and .lrtemplate presets, .cube LUTs, and a free iPhone app. Object removal and collage, as stated."
h1: "Lightframes vs Spectrum"
lead: "Pick Spectrum if you want a free browser RAW editor that imports .xmp and .lrtemplate presets and .cube LUTs, exports the full picture in tiles, and also ships as a free iPhone and iPad app. Pick Lightframes if you want the MIT source, object removal, and a collage plus a seamless carousel, with an 8192 px cap and no .lrtemplate import. Spectrum says photos are not uploaded, and it does not state object removal, a collage, or an open-source licence for the editor."
order: 9
updated: 2026-12-20
faq:
  - q: "Does Spectrum upload RAW files?"
    a: "No, according to its [RAW editor page](https://spectrum-editor.app/raw-editor). Files are developed in the browser, and Spectrum says it has no server that receives photos. Lightframes is the same idea: no uploads."
  - q: "Can Spectrum open Lightroom .xmp and .lrtemplate presets?"
    a: "Yes. The [presets page](https://spectrum-editor.app/lightroom-presets) lists .xmp, .lrtemplate, and packs up to 256 MB in .zip or .rar. Sharpening, lens profiles, camera profiles and masks in a preset are not carried over. Lightframes reads .xmp only, not .lrtemplate."
  - q: "Does Spectrum apply a .cube LUT to many photos?"
    a: "It imports one or more .cube files as looks. The homepage says you can edit and export one photo or many at once, and the presets page says you can copy an edit onto other photos. A control that applies one .cube to a selection is not stated on the LUT page. Lightframes applies an imported .cube to a filmstrip selection."
  - q: "Is the Spectrum iPhone app free?"
    a: "The RAW editor page says that on iPhone and iPad, Spectrum is a free app on the App Store with the same editor. It also says the browser editor has no paid version, no account and no advertising."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe or with Spectrum. Spectrum is a product of Alien-dev.

## Comparison

| | **Lightframes** | **Spectrum** |
| --- | --- | --- |
| **RAW support** | Yes. LibRaw in WebAssembly opens ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. The preview is a half-size decode. Export develops the sensor data again, up to 8192 px on the long edge, and falls back to the embedded JPEG if LibRaw cannot develop the file. JPEG, PNG, WebP and HEIC/HEIF open too. | Yes. LibRaw in WebAssembly. The [RAW editor page](https://spectrum-editor.app/raw-editor) names CR3, CR2, NEF, ARW, RAF, DNG, ORF, RW2, PEF, X3F and the other formats LibRaw supports. Editing uses a half-size copy. Export develops the full picture in tiles. A size cap in pixels is not stated. |
| **XMP preset import** | Yes, in the Presets tab, including onto a filmstrip selection. Mapped settings include exposure, contrast, highlights, shadows, whites, blacks, temperature and tint, vibrance, saturation, texture, clarity, dehaze, tone curves, HSL, colour grading or split toning, sharpening, noise reduction, vignette and grain. Camera profiles, lens corrections, calibration, local masks and legacy `.lrtemplate` files are not imported. | Yes. `.xmp`, `.lrtemplate`, and `.zip` or `.rar` packs ([presets](https://spectrum-editor.app/lightroom-presets)). Exposure, white balance, presence, HSL, curves, colour grading, grain and vignette carry over. Sharpening, lens corrections, camera profiles and masks do not. |
| **.cube LUT batch** | Yes. Import a `.cube` file as a preset, set intensity from 0 to 100%, and apply it to a filmstrip selection. | Import one or more `.cube` 3D LUTs (2 to 65 points per side) as looks, with a strength slider ([LUTs](https://spectrum-editor.app/luts)). Copying an edit onto other photos is documented. Applying one `.cube` to a selection is not stated on that page. |
| **Object removal** | Yes, on the device. The MI-GAN model is downloaded from Hugging Face the first time. The photo is not uploaded with that download. | Not stated. The RAW editor page describes gradient, circle and brightness masks. It does not describe object removal. |
| **Collage / carousel** | Yes. A collage of up to 9 photos, and a seamless Instagram carousel of 2 to 10 slides cut from one strip. | Not stated. |
| **Uploads** | No uploads. Photos stay in the browser. Edits and presets are stored in IndexedDB on that device. Page visits use cookieless Vercel Web Analytics. The first object-removal download shows your IP to Hugging Face, like any download. | No uploads. The [homepage](https://spectrum-editor.app/) says photos are opened, edited and exported by the browser and never uploaded. The about page says an optional visit count is sent only if you accept, and that an anonymous error report can be turned off. |
| **Open source / licence** | [MIT](https://github.com/joancomadran/lightframes). Source on GitHub. | Not stated for the editor. The [about page](https://spectrum-editor.app/about) says it is built on open-source libraries, including LibRaw and Skia, and lists them in Settings. A licence for Spectrum itself is not stated. |
| **Price** | Free. No account. Creator, an optional one-time key in development, adds 4× AI upscale and AI on batches. | Free. The RAW editor page says there is no paid version, no account and no advertising, and that the iPhone and iPad app is free. |
| **Offline / PWA** | Installable PWA. Editing works offline after the app has loaded. | Yes, after the first visit. Chrome, Edge and Android can install it like an app. iPhone and iPad use the App Store app. The word PWA is not used. |
| **Platforms** | Current Chrome, Edge, Brave, Firefox and Safari, including Chromebooks. The editor interface is English. The site is English and Spanish. | Chrome, Edge, Firefox or Safari, on a computer or an Android phone. A separate free app for iPhone and iPad. HEIC, TIFF and JPEG open as well as RAW. |

## When Spectrum is the better choice

Pick Spectrum when the preset pack is still `.lrtemplate`, or when it arrives as a `.zip` or `.rar` up to 256 MB. Lightframes reads a `.xmp` or a `.cube` you choose. It does not open `.lrtemplate` files or a packed archive.

It is also the closer match when the export has to be the full picture. The [RAW editor page](https://spectrum-editor.app/raw-editor) says export develops the file in tiles, and it publishes times for cameras up to 102 megapixels. Lightframes stops the long edge at 8192 px. The same page says the iPhone and iPad app is free and uses the same editor. Lightframes has no App Store app.

## When Lightframes is the better choice

Pick Lightframes when you want the source on GitHub under the MIT licence, or when the session has to [remove an object](/tools/remove-objects-from-photos), build a [collage](/tools/photo-collage-maker) or cut a [seamless carousel](/tools/instagram-carousel-maker). Those three are not stated on the Spectrum pages checked on 6 December 2026. Open the [editor](/editor) and import the `.xmp` or the `.cube`. No uploads.

For a desktop RAW library, see [Lightframes vs darktable](/compare/lightframes-vs-darktable). The wider roundup is [free Lightroom alternatives](/blog/free-lightroom-alternatives).
