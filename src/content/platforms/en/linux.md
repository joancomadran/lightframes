---
key: linux
slug: linux
title: "Edit RAW photos on Linux in the browser"
description: "Edit RAW photos and apply .xmp presets and .cube LUTs in Firefox or Chrome on Linux. No Wine, no Flatpak install, photos never leave your device."
h1: "Edit RAW photos on Linux"
lead: "Open Lightframes in Firefox or Chrome on Linux to edit RAW photos and apply .xmp presets and .cube LUTs in the browser. There is no Wine prefix, no Flatpak or AppImage to install, and photos never leave your device. If you specifically want Lightroom on Linux, Ubuntu notes or a Wine comparison, use the Lightroom on Linux guide linked below."
order: 3
updated: 2026-12-19
faq:
  - q: "Can I edit RAW photos on Linux without installing an app?"
    a: "Yes. Open Lightframes in Firefox, Chrome, Edge or Brave. RAW support is LibRaw in WebAssembly for ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. Photos are processed on the machine and are not uploaded."
  - q: "Can I use my Lightroom .xmp presets on Linux?"
    a: "Yes. On Linux it is the same browser app: open Presets and import a .xmp develop preset. Lightframes maps exposure, contrast, highlights, shadows, whites, blacks, temperature and tint (relative values; Kelvin approximated), vibrance, saturation, texture, clarity, dehaze, the tone curve (master and red, green and blue), HSL, colour grading or split toning, sharpening, luminance and colour noise reduction, post-crop vignette (amount and midpoint) and grain (amount and size). Camera profiles, lens corrections, calibration and masks are not imported. Legacy .lrtemplate files are not read. You can apply the preset to the open photo, including RAW in ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF and SRW. Photos are not uploaded. The same import list is on [XMP presets without Lightroom](/xmp-presets-without-lightroom)."
  - q: "Does Lightframes run on Linux?"
    a: "Yes, in a current browser: Firefox, Chrome, Edge or Brave. It is the same web app. Photos are processed on the machine with WebAssembly and are not uploaded. You do not install Wine, a Flatpak or an AppImage."
  - q: "Is there an official Lightroom for Linux?"
    a: "No. Adobe’s published desktop requirements for Lightroom list Windows and macOS, not a Linux build ([system requirements](https://helpx.adobe.com/lightroom-cc/system-requirements.html)). Wine installs, Ubuntu notes and the other unofficial paths are covered in [Lightroom on Linux](/blog/lightroom-on-linux)."
  - q: "Should I install darktable instead?"
    a: "Install it if you want a catalogue, tethered shooting and the desktop pipeline. It is GPL, version 3 or later, and its FAQ says presets from Lightroom are not compatible. The Flatpak build, as of September 2026, does not include darktable’s AI features."
  - q: "Can I batch-export from the browser?"
    a: "Yes. Select photos, paste edits or apply a preset, and export a ZIP of JPEG, PNG or WebP files. There is no long-term catalogue in the browser; the session is IndexedDB on that machine."
---

Lightroom and Camera Raw are trademarks of Adobe. Lightframes is independent and is not affiliated with Adobe.

## Edit RAW and apply presets in a Linux browser

Lightframes is a free, open-source (MIT) photo editor that runs entirely in the browser. On Linux, open the [editor](/editor) in Firefox or a Chromium browser. You do not install Wine, a Flatpak or an AppImage. RAW support is LibRaw in WebAssembly (ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF, SRW). Preview is half-size 16-bit; export goes back to the sensor data, capped at 8192 px on the long edge.

Chromium can open a folder through the directory picker. Firefox does not provide that API, so it uses the multi-file dialog instead. Either way the bytes stay on the device. Import `.xmp` and `.cube` from Presets. The editor UI is English.

This page is the product landing for that browser workflow: open a RAW or JPEG, apply a develop preset or a 3D LUT, and export. Photos never leave your device.

AI tools run in the page: background removal and the subject mask download from this site (about 45 MB and a 5 MB upscaler), and object removal downloads MI-GAN from Hugging Face once. The photo is not part of that request.

## Looking for Lightroom on Linux?

Adobe Lightroom’s [desktop requirements](https://helpx.adobe.com/lightroom-cc/system-requirements.html) name Windows and macOS, not Linux. Lightframes is the no-install option when the job is a RAW edit or an `.xmp` / `.cube` look. It is not Lightroom, and it does not open a Lightroom catalogue.

If you are searching for Lightroom on Linux, Lightroom on Ubuntu, or a Wine comparison, use the longer guide: [Lightroom on Linux](/blog/lightroom-on-linux). That post covers unofficial Wine notes, Lightroom on the web, a Windows virtual machine and native editors. Come back here when you want the browser editor itself.

## When a native Linux app is the better fit

darktable is the usual installed answer on Linux. The project says it should appear in your package manager, and it also ships an AppImage and a Flatpak ([install](https://www.darktable.org/install/)). The [FAQ](https://www.darktable.org/about/faq/) says styles from other programs are not compatible, and that LUTs in several formats are the bridge. The same FAQ says the Flatpak does not include its AI features as of September 2026. Read [Lightframes vs darktable](/compare/lightframes-vs-darktable) before you pick one for a whole archive.

For what the free Lightroom mobile tier includes, and what stays paid, see [Lightframes vs Lightroom](/compare/lightframes-vs-lightroom) and the [roundup](/blog/free-lightroom-alternatives).
