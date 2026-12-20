---
key: lightframes-vs-mes-darkroom
slug: lightframes-vs-mes-darkroom
title: "Lightframes vs MES Darkroom"
description: "Lightframes or MES Darkroom as a free Lightroom alternative online: a browser library that reads .xmp sidecars, or presets, .cube LUTs, collage and no uploads."
h1: "Lightframes vs MES Darkroom"
lead: "Pick MES Darkroom if you want a free browser photo library: open a folder, rate and keyword, read develop settings from Lightroom .xmp sidecars, and batch-export JPEG, PNG or WebP. Pick Lightframes if the job is a preset .xmp or a .cube you already have, object removal, or a collage and carousel, without a catalogue. Darkroom says photos are not uploaded, and its page does not state .cube import, a preset-file importer, object removal, or a collage."
order: 11
updated: 2026-12-20
faq:
  - q: "Does MES Darkroom upload photos?"
    a: "No. Its page says everything happens in the browser tab: photos are read from the folder you open, processed with WebGL, and exported back to the computer. Lightframes also keeps photos in the browser: no uploads."
  - q: "Can MES Darkroom import a Lightroom .xmp preset?"
    a: "Not stated as a preset you pick from a file. The page says that if Lightroom has written an .xmp sidecar next to each RAW, Darkroom reads ratings, labels, keywords and most develop settings from those files. Profiles and masks are not copied. Lightframes imports a preset .xmp you choose, and does not auto-read a sidecar."
  - q: "Does MES Darkroom apply .cube LUTs or remove objects?"
    a: ".cube import is not stated. Healing spots are listed. Object removal is not stated. The page points to MES Photo Editor, a separate tool, for layers and AI background removal. Lightframes imports .cube files and removes objects in the same editor."
  - q: "Is MES Darkroom open source?"
    a: "The Darkroom page does not state a licence. The repository for mes.fm says the code is public so it can be viewed, that it is not open source, and that no licence is granted. Lightframes is MIT."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe. MES Darkroom is a Math Easy Solutions app, and the Darkroom page says it is not made by Adobe.

## Comparison

| | **Lightframes** | **MES Darkroom** |
| --- | --- | --- |
| **RAW support** | Yes. LibRaw in WebAssembly opens ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. The preview is a half-size decode. Export develops the sensor data again, up to 8192 px on the long edge, and falls back to the embedded JPEG if LibRaw cannot develop the file. JPEG, PNG, WebP and HEIC/HEIF open too. | Yes. LibRaw in the browser, to 16-bit linear colour. The [Darkroom page](https://mes.fm/darkroom) names Sony, Canon, Nikon, Fujifilm, Olympus / OM System, Panasonic, Pentax, Leica, Hasselblad and DNG, plus JPEG, PNG, WebP, TIFF and HEIC. File extensions are not listed one by one. Export is JPEG, PNG or WebP, at any size. |
| **XMP preset import** | Yes, in the Presets tab, including onto a filmstrip selection. Mapped settings include exposure, contrast, highlights, shadows, whites, blacks, temperature and tint, vibrance, saturation, texture, clarity, dehaze, tone curves, HSL, colour grading or split toning, sharpening, noise reduction, vignette and grain. Camera profiles, lens corrections, calibration, local masks and legacy `.lrtemplate` files are not imported. | Sidecar read, not a preset importer. If you save metadata to files in Lightroom Classic, ratings, labels, keywords and most develop settings are read from the `.xmp` next to each RAW. Profiles and masks are not copied. Importing a preset file you choose is not stated. `.lrtemplate` is not stated. |
| **.cube LUT batch** | Yes. Import a `.cube` file as a preset, set intensity from 0 to 100%, and apply it to a filmstrip selection. | Not stated. |
| **Object removal** | Yes, on the device. The MI-GAN model is downloaded from Hugging Face the first time. The photo is not uploaded with that download. | Not stated. Healing spots are listed. AI background removal is described on MES Photo Editor, which you open from Develop, not as a Darkroom tool. |
| **Collage / carousel** | Yes. A collage of up to 9 photos, and a seamless Instagram carousel of 2 to 10 slides cut from one strip. | Not stated inside Darkroom. The FAQ says you can send the developed photo to MES Photo Editor to combine pictures. A carousel is not stated. |
| **Uploads** | No uploads. Photos stay in the browser. Edits and presets are stored in IndexedDB on that device. Page visits use cookieless Vercel Web Analytics. The first object-removal download shows your IP to Hugging Face, like any download. | No uploads. The page says photos never leave the computer. Edits stay in browser storage, or in a `.mesdr` file next to the photo if you turn that on. |
| **Open source / licence** | [MIT](https://github.com/joancomadran/lightframes). Source on GitHub. | Not stated on the Darkroom page. The [mes.fm repository](https://github.com/matheasy/mes.fm) says the code is public, not open source, and that no licence is granted. All rights reserved. |
| **Price** | Free. No account. Creator, an optional one-time key in development, adds 4× AI upscale and AI on batches. | Free, as the page states. A paid tier is not stated. |
| **Offline / PWA** | Installable PWA. Editing works offline after the app has loaded. | Not stated. The page does not mention offline use or a PWA. |
| **Platforms** | Current Chrome, Edge, Brave, Firefox and Safari, including Chromebooks. The editor interface is English. The site is English and Spanish. | In the browser. Chrome, Edge, Brave or Opera on a computer can open a folder and save next to the photos. Safari and Firefox can open a folder and edit, and save exports as downloads. |

## When MES Darkroom is the better choice

Pick MES Darkroom when the job is the folder, not one preset. The [page](https://mes.fm/darkroom) describes ratings, flags, colour labels, keywords, subfolders, and copy and paste of develop settings onto every selected photo. Edits can sit in a small `.mesdr` file next to the photos so the folder can move to another computer. Lightframes has no catalogue. The session lives in the browser tab.

It is also the closer match when Lightroom has already written sidecars. Darkroom reads those develop settings when you open the folder. Lightframes does not. You import the preset file yourself. Export size is "any size" on the Darkroom page. Lightframes stops at 8192 px on the long edge.

## When Lightframes is the better choice

Pick Lightframes when you have a preset `.xmp` or a `.cube` and no sidecars, or when the session has to [remove an object](/tools/remove-objects-from-photos), build a [collage](/tools/photo-collage-maker) or cut a [seamless carousel](/tools/instagram-carousel-maker). Open the [editor](/editor). No uploads. The source is MIT.

Darkroom does not state those three jobs, and its site repository says the code is not open source. For an installed GPL library, see [Lightframes vs darktable](/compare/lightframes-vs-darktable). The wider roundup is [free Lightroom alternatives](/blog/free-lightroom-alternatives).
