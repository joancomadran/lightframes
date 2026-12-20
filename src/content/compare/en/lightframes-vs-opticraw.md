---
key: lightframes-vs-opticraw
slug: lightframes-vs-opticraw
title: "Lightframes vs OpticRaw"
description: "Lightframes or OpticRaw to apply .xmp presets online: RAW in the browser, .cube LUTs, batch paste, object removal and collage. Price and uploads, as stated."
h1: "Lightframes vs OpticRaw"
lead: "Pick OpticRaw if you want a free browser develop tool that imports .xmp presets and .cube LUTs, including embedded look profiles, and pastes a look across a shoot, with a free Mac and Windows app that works offline. Pick Lightframes if you want a published MIT licence, object removal, and collage and carousel export, with an 8192 px cap and no .lrtemplate import. OpticRaw says photos are not uploaded, and it does not state a collage, a carousel, object removal, or an open-source licence."
order: 10
updated: 2026-12-20
faq:
  - q: "Does OpticRaw upload photos?"
    a: "Its homepage says no. Decoding, editing and export happen in the browser tab, with no account. Lightframes is the same rule: no uploads."
  - q: "Can OpticRaw import Lightroom .xmp presets and .cube LUTs?"
    a: "Yes. The presets page says Import accepts an .xmp file or a .cube LUT, stores it in the browser, and that you can paste the look onto a batch. .lrtemplate files need converting to .xmp first. Lightframes also imports .xmp and .cube, and does not import .lrtemplate. It does not decode embedded look profiles."
  - q: "Does OpticRaw remove objects?"
    a: "Not stated as object removal. The homepage lists heal and clone. Filling the gap after removing an object is not stated. Lightframes does that on the device."
  - q: "Is OpticRaw open source, and does it work offline?"
    a: "An open-source licence is not stated on the pages checked. The homepage says you can install the site as a PWA, and it does not say that PWA works offline. The download page says the Mac and Windows app works fully offline and is free."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe or with OpticRaw.

## Comparison

| | **Lightframes** | **OpticRaw** |
| --- | --- | --- |
| **RAW support** | Yes. LibRaw in WebAssembly opens ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. The preview is a half-size decode. Export develops the sensor data again, up to 8192 px on the long edge, and falls back to the embedded JPEG if LibRaw cannot develop the file. JPEG, PNG, WebP and HEIC/HEIF open too. | Yes. LibRaw in WebAssembly. The [homepage](https://opticraw.com/) lists ARW, CR3, CR2, NEF, DNG, RAF, RW2, ORF and PEF, and also SRW, NRW, SR2, 3FR and IIQ, plus JPEG, PNG, WebP and HEIC. Export is JPEG or PNG. A pixel cap is not stated. The page says full resolution. |
| **XMP preset import** | Yes, in the Presets tab, including onto a filmstrip selection. Mapped settings include exposure, contrast, highlights, shadows, whites, blacks, temperature and tint, vibrance, saturation, texture, clarity, dehaze, tone curves, HSL, colour grading or split toning, sharpening, noise reduction, vignette and grain. Camera profiles, lens corrections, calibration, local masks and legacy `.lrtemplate` files are not imported. | Yes. The [presets page](https://opticraw.com/use-xmp-presets-online) maps white balance, exposure, contrast, highlights, shadows, whites, blacks, vibrance, saturation, curves, HSL, colour grading, grain, vignette and black and white mixes. Embedded look profiles with 3D colour tables are decoded. `.lrtemplate` must be converted to `.xmp` first. Amount runs from 0 to 150%. |
| **.cube LUT batch** | Yes. Import a `.cube` file as a preset, set intensity from 0 to 100%, and apply it to a filmstrip selection. | A `.cube` imports as a preset on that same page, which also says you can paste the look onto a batch. The homepage documents Copy Settings, then Paste to All. |
| **Object removal** | Yes, on the device. The MI-GAN model is downloaded from Hugging Face the first time. The photo is not uploaded with that download. | Not stated. The homepage lists heal and clone, and on-device Select Subject and Select Sky. Filling a removed object is not stated. |
| **Collage / carousel** | Yes. A collage of up to 9 photos, and a seamless Instagram carousel of 2 to 10 slides cut from one strip. | Not stated. |
| **Uploads** | No uploads. Photos stay in the browser. Edits and presets are stored in IndexedDB on that device. Page visits use cookieless Vercel Web Analytics. The first object-removal download shows your IP to Hugging Face, like any download. | No uploads. The homepage says photos stay on the device, with no account and no server. |
| **Open source / licence** | [MIT](https://github.com/joancomadran/lightframes). Source on GitHub. | Not stated. |
| **Price** | Free. No account. Creator, an optional one-time key in development, adds 4× AI upscale and AI on batches. | Free. The homepage lists $0.00 and says there is no watermark, no account, no locked pro features and no trial. The [download page](https://opticraw.com/download) says the desktop app is free, with no subscription. |
| **Offline / PWA** | Installable PWA. Editing works offline after the app has loaded. | The homepage says you can install it as a PWA. Offline use of that PWA is not stated. The Mac and Windows app is described as fully offline. |
| **Platforms** | Current Chrome, Edge, Brave, Firefox and Safari, including Chromebooks. The editor interface is English. The site is English and Spanish. | Chrome, Edge, Firefox and Safari on desktop, plus a PWA. Native apps for macOS (Apple silicon and Intel) and Windows 10 and 11, 64-bit. Linux is not stated. |

## When OpticRaw is the better choice

Pick OpticRaw when the preset depends on an embedded look profile. Its [presets page](https://opticraw.com/use-xmp-presets-online) says those 3D colour tables are decoded. Lightframes skips camera profiles, so a profile-based pack will not match.

It is also the closer match when you want a native app that keeps a project on disk and works with no connection. The [download page](https://opticraw.com/download) says that app is free on macOS and Windows, and that the editing tools match the browser. Lightframes does not ship a desktop installer. Its export long edge stops at 8192 px. OpticRaw does not state a pixel cap.

## When Lightframes is the better choice

Pick Lightframes when the session has to [remove an object](/tools/remove-objects-from-photos), build a [collage](/tools/photo-collage-maker) or cut a [seamless carousel](/tools/instagram-carousel-maker), or when you want the MIT source. Those three jobs are not stated on the OpticRaw pages checked on 6 December 2026. Open the [editor](/editor), import the `.xmp` or the `.cube`, and apply it to the selection. No uploads.

For a desktop RAW library with a published GPL licence, see [Lightframes vs darktable](/compare/lightframes-vs-darktable). The wider roundup is [free Lightroom alternatives](/blog/free-lightroom-alternatives).
