---
key: lightframes-vs-rawjock
slug: lightframes-vs-rawjock
title: "Lightframes vs RawJock"
description: "Lightframes or RawJock (FotoJock) in the browser: RAW, .xmp and .lrtemplate presets, .cube LUTs, collage and uploads. What each site states."
h1: "Lightframes vs RawJock"
lead: "Pick RawJock (FotoJock) if you want a free browser RAW editor that imports .xmp and .lrtemplate presets, makes a collage of 1 to 16 photos, and says it exports at full resolution. Pick Lightframes if you want the MIT source, a .cube LUT on a whole selection, object removal, and a seamless Instagram carousel, with an 8192 px export cap and no .lrtemplate import. Both say photos are not uploaded."
order: 8
updated: 2026-12-20
faq:
  - q: "Does RawJock upload photos?"
    a: "Its pages say no. The [RAW editor page](https://fotojockovic.com/rawjock/raw-photo-editor) says files you open are never uploaded, and that RawJock downloads only its own program files and, if you switch them on, optional AI models. Lightframes also keeps photos in the browser: no uploads."
  - q: "Can RawJock apply Lightroom .xmp presets?"
    a: "Yes. The [import page](https://fotojockovic.com/rawjock/import-lightroom-presets) says it reads .xmp and .lrtemplate files, maps a long list of develop settings, and does not apply creative profiles or embedded colour tables. Lightframes imports .xmp only, and skips profiles, lens corrections, masks and .lrtemplate files."
  - q: "Which one applies a .cube LUT to a batch?"
    a: "Lightframes imports a .cube as a preset and applies it to a filmstrip selection. RawJock imports .cube, .3dl and Hald CLUT files in the Looks panel. Its RAW editor page says imported Lightroom presets can go on many photos. Applying a .cube to a selection in one step is not stated."
  - q: "Is RawJock open source?"
    a: "Partly, and only the pieces it names. The RAW editor FAQ says the RAW decoder (rawler, LGPL-2.1) and the HEIC decoder (libheif, LGPL-3.0) are open source, and that the rest is their own code. An open-source licence for the editor itself is not stated. Lightframes is MIT."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe or with FotoJock. RawJock is a FotoJock product.

## Comparison

| | **Lightframes** | **RawJock** |
| --- | --- | --- |
| **RAW support** | Yes. LibRaw in WebAssembly opens ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. The preview is a half-size decode. Export develops the sensor data again, up to 8192 px on the long edge, and falls back to the embedded JPEG if LibRaw cannot develop the file. JPEG, PNG, WebP and HEIC/HEIF open too. | Yes. The [RAW editor page](https://fotojockovic.com/rawjock/raw-photo-editor) says about 850 camera models through the rawler decoder, plus standard DNG, and that Nikon High Efficiency RAW and Sigma Foveon files are not decoded. It says export is at full resolution. |
| **XMP preset import** | Yes, in the Presets tab, including onto a filmstrip selection. Mapped settings include exposure, contrast, highlights, shadows, whites, blacks, temperature and tint, vibrance, saturation, texture, clarity, dehaze, tone curves, HSL, colour grading or split toning, sharpening, noise reduction, vignette and grain. Camera profiles, lens corrections, calibration, local masks and legacy `.lrtemplate` files are not imported. | Yes. `.xmp` and `.lrtemplate`, many files at once, with an amount slider from 0 to 200% ([import](https://fotojockovic.com/rawjock/import-lightroom-presets)). Profiles and embedded colour tables are not applied. Linear and radial gradient masks are mapped. Brush masks and AI masks in a preset are not. |
| **.cube LUT batch** | Yes. Import a `.cube` file as a preset, set intensity from 0 to 100%, and apply it to a filmstrip selection. | Import `.cube`, `.3dl` and Hald CLUT files in the Looks panel, with an amount slider. The RAW editor page says imported Lightroom presets apply to one photo or many. Applying a `.cube` to a selection in one step is not stated. |
| **Object removal** | Yes, on the device. The MI-GAN model is downloaded from Hugging Face the first time. The photo is not uploaded with that download. | Heal and clone of small spots, plus a dust-spot finder, are documented ([masks](https://fotojockovic.com/rawjock/docs/masks-and-retouch)). Filling the gap after removing an object is not stated. |
| **Collage / carousel** | Yes. A collage of up to 9 photos, and a seamless Instagram carousel of 2 to 10 slides cut from one strip. | Collage of 1 to 16 photos, saved as JPEG, PNG, TIFF, WebP, AVIF or JPEG XL ([library](https://fotojockovic.com/rawjock/docs/library)). A carousel that continues one picture across slides is not stated. |
| **Uploads** | No uploads. Photos stay in the browser. Edits and presets are stored in IndexedDB on that device. Page visits use cookieless Vercel Web Analytics. The first object-removal download shows your IP to Hugging Face, like any download. | No uploads, as the [RAW editor page](https://fotojockovic.com/rawjock/raw-photo-editor) puts it: decoding, editing and export run in the browser. Optional AI models download only after you switch them on. |
| **Open source / licence** | [MIT](https://github.com/joancomadran/lightframes). Source on GitHub. | The RAW editor FAQ says rawler (LGPL-2.1) and libheif (LGPL-3.0) are open source and ship unmodified, and that the rest is their own code ([credits](https://fotojockovic.com/rawjock/credits)). An open-source licence for the editor is not stated. |
| **Price** | Free. No account. Creator, an optional one-time key in development, adds 4× AI upscale and AI on batches. | Free. The RAW editor FAQ says there is no paid version, no subscription, no account and no watermark. |
| **Offline / PWA** | Installable PWA. Editing works offline after the app has loaded. | Yes, after the first visit. Chrome or Edge can install it as an app. The word PWA is not used on that page. |
| **Platforms** | Current Chrome, Edge, Brave, Firefox and Safari, including Chromebooks. The editor interface is English. The site is English and Spanish. | The browser on Windows, macOS, Linux, ChromeOS, tablets and phones. Drawing uses WebGPU or WebGL2 in current Chrome, Edge, Safari and Firefox, with a processor fallback. |

## When RawJock is the better choice

Pick RawJock when the file has to come out at the size the sensor captured. Lightframes stops the long edge at 8192 px. RawJock’s [RAW editor page](https://fotojockovic.com/rawjock/raw-photo-editor) says export develops the RAW at full resolution, one photo or a selection, to JPEG, JPEG XL, TIFF, PNG, WebP or AVIF.

It is also the closer match when the preset pack is still `.lrtemplate`, when you want linear and radial masks from the preset, or when the job is a library: ratings, keywords, albums and XMP sidecars, plus HDR merge, panorama stitching and a collage of up to 16 photos. The same page says the editor works offline after the first visit.

On 6 December 2026, [fotojockovic.com/rawjock](https://fotojockovic.com/rawjock) said the editor was temporarily unavailable for maintenance. The feature pages were still up. Check that page before you rely on it for a shoot.

## When Lightframes is the better choice

Pick Lightframes when the look is a `.cube` you want on every frame in the filmstrip, or when the job is [object removal](/tools/remove-objects-from-photos), a [collage](/tools/photo-collage-maker) or a [seamless carousel](/tools/instagram-carousel-maker). Open the [editor](/editor), import the `.xmp` or the `.cube` (profiles, lens corrections, masks and `.lrtemplate` files are skipped), and export. No uploads.

You give up the library, the full-resolution claim, `.lrtemplate` import and the HDR and panorama tools RawJock documents. For a desktop RAW catalogue, see [Lightframes vs darktable](/compare/lightframes-vs-darktable). The wider roundup is [free Lightroom alternatives](/blog/free-lightroom-alternatives).
