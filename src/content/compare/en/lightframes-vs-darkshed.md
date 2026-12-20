---
key: lightframes-vs-darkshed
slug: lightframes-vs-darkshed
title: "Lightframes vs DarkShed"
description: "Lightframes or DarkShed for a free Lightroom alternative: a hosted browser editor with no uploads, or a MIT app you run yourself with .xmp and .cube import."
h1: "Lightframes vs DarkShed"
lead: "Pick DarkShed if you want a free MIT editor you run yourself, with .xmp, .lrtemplate and .cube import, masks, and a batch ZIP, on your computer or a phone on the same network. Pick Lightframes if you want to open a site with nothing to download, remove an object, and export a collage or a seamless carousel. DarkShed says photos are never uploaded, including to your own server, and it does not state object removal or a collage."
order: 12
updated: 2026-12-20
faq:
  - q: "Does DarkShed upload photos?"
    a: "Its homepage says no. RAW decoding and rendering happen on the device, and photos are never uploaded, not even to your own server. Lightframes is a hosted site with the same rule for the photo: no uploads."
  - q: "Can DarkShed import Lightroom presets and .cube LUTs?"
    a: "Yes. The homepage says it imports .xmp, .lrtemplate and .zip presets, and .cube LUTs, and that you can export your own preset as .xmp. Lightframes imports .xmp and .cube, and does not import .lrtemplate."
  - q: "Is DarkShed an online editor I can open without installing?"
    a: "Not as a public website. The homepage says you download it for Mac, Windows or Linux, start it, and the browser opens the editor. A phone on the same network uses the address it shows. Docker is another way to run it."
  - q: "Does DarkShed remove objects or make a collage?"
    a: "Not stated. Spot healing is listed. Object removal, a collage and a carousel are not stated. Lightframes does all three in the browser."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe or with DarkShed.

## Comparison

| | **Lightframes** | **DarkShed** |
| --- | --- | --- |
| **RAW support** | Yes. LibRaw in WebAssembly opens ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. The preview is a half-size decode. Export develops the sensor data again, up to 8192 px on the long edge, and falls back to the embedded JPEG if LibRaw cannot develop the file. JPEG, PNG, WebP and HEIC/HEIF open too. | Yes. LibRaw in WebAssembly. The [homepage](https://hertn.github.io/darkshed/) names Fujifilm RAF, DNG, CR2/CR3, NEF, ARW and more, plus JPEG, PNG and HEIC, with a profile that matches the camera JPEG. A pixel cap is not stated. Export includes 16-bit TIFF. |
| **XMP preset import** | Yes, in the Presets tab, including onto a filmstrip selection. Mapped settings include exposure, contrast, highlights, shadows, whites, blacks, temperature and tint, vibrance, saturation, texture, clarity, dehaze, tone curves, HSL, colour grading or split toning, sharpening, noise reduction, vignette and grain. Camera profiles, lens corrections, calibration, local masks and legacy `.lrtemplate` files are not imported. | Yes. Import `.xmp`, `.lrtemplate` and `.zip` presets. Which develop settings carry over is not stated on the homepage. You can export your own preset as `.xmp`. |
| **.cube LUT batch** | Yes. Import a `.cube` file as a preset, set intensity from 0 to 100%, and apply it to a filmstrip selection. | Import `.cube` LUTs is stated. Batch export as a ZIP is stated. Applying one `.cube` to a selection is not stated on the homepage. |
| **Object removal** | Yes, on the device. The MI-GAN model is downloaded from Hugging Face the first time. The photo is not uploaded with that download. | Not stated. Spot healing is listed. |
| **Collage / carousel** | Yes. A collage of up to 9 photos, and a seamless Instagram carousel of 2 to 10 slides cut from one strip. | Not stated. |
| **Uploads** | No uploads. Photos stay in the browser. Edits and presets are stored in IndexedDB on that device. Page visits use cookieless Vercel Web Analytics. The first object-removal download shows your IP to Hugging Face, like any download. | No uploads. The homepage says photos are never uploaded, not even to your own server. |
| **Open source / licence** | [MIT](https://github.com/joancomadran/lightframes). Source on GitHub. | MIT, stated on the homepage. The page marks the app as beta. |
| **Price** | Free. No account. Creator, an optional one-time key in development, adds 4× AI upscale and AI on batches. | Free. No account and no ads. A Ko-fi link is optional. A paid tier is not stated. |
| **Offline / PWA** | Installable PWA. Editing works offline after the app has loaded. | You start it on your own computer, or with Docker, so the editor is not a hosted site. The homepage does not use the words offline or PWA. On iPhone or iPad it says to add the local address to the home screen. |
| **Platforms** | Current Chrome, Edge, Brave, Firefox and Safari, including Chromebooks. The editor interface is English. The site is English and Spanish. | Download for Mac (Apple silicon or Intel), Windows or Linux. Docker is documented. A touch layout for iPhone and iPad, reached from the address the desktop app shows. |

## When DarkShed is the better choice

Pick DarkShed when the preset pack is `.lrtemplate` or a `.zip`, and when you want the editor on your own machine with the MIT text on the [homepage](https://hertn.github.io/darkshed/). Lightframes does not import `.lrtemplate` files. DarkShed also lists masks (linear, radial, brush and range), a vectorscope, ratings and flags, and export to JPEG, PNG, WebP or 16-bit TIFF, one photo or a ZIP. A pixel cap is not stated. Lightframes stops at 8192 px.

It is the practical choice when presets should sync between a computer and a phone without a vendor account: you run the app, and a phone on the same network opens the address it prints. That is a setup step. It is not a link you open on a borrowed Chromebook.

## When Lightframes is the better choice

Pick Lightframes when you do not want to download or start a server. Open the [editor](/editor), import the `.xmp` or the `.cube`, and apply it to the selection. The same session [removes objects](/tools/remove-objects-from-photos), builds a [collage](/tools/photo-collage-maker) and cuts a [seamless carousel](/tools/instagram-carousel-maker). DarkShed does not state those three. No uploads.

For an installed library with a GPL licence and no server of your own, see [Lightframes vs darktable](/compare/lightframes-vs-darktable). The wider roundup is [free Lightroom alternatives](/blog/free-lightroom-alternatives).
