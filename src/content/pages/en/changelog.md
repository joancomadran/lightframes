---
key: changelog
slug: changelog
title: "Changelog: What's New in Lightframes"
description: "Every update to Lightframes, the free in-browser photo editor: new tools, editing features and fixes, newest first, with the date each one shipped."
h1: "Changelog"
updated: 2026-12-14
schemaType: WebPage
---

What's changed in Lightframes, newest first. The full history is in the [commit log on GitHub](https://github.com/joancomadran/lightframes/commits/main).

## 14 December 2026

- **Work folders.** In Chrome and Edge on a computer, open a shoot's folder and Lightframes works right on it: edits, stars and flags are saved next to the photos in a small `lightframes.json` file, so the folder opens again exactly as you left it, even if the browser clears its storage. The originals are never touched.
- **Export into the folder.** With a work folder open, exports go straight into its `Exports` subfolder, without downloads or ZIPs, and never over an existing file.
- **Filename variables.** Name exports with `{n}` (a running number), `{date}`, `{folder}` and `{stars}` as well as `{name}`, for example `{folder}_{date}_{n}`.
- **Lens blur.** Refocus after the shot: a depth model estimates how far away each part of the photo is, you tap what should stay sharp, and the rest blurs by distance, like a wide-open lens. Runs on your device.
- **Easier to find.** Sharpening and noise reduction now live in Adjust › Detail, AI upscale has its own button in Retouch & AI, and the tools have clearer names. Notes about each AI tool sit behind an (i).
- **Fully in Spanish.** Every label of the Spanish editor is now translated.

## 12 December 2026

- **Better on phones.** Tools split into tabs inside the bottom sheet, sliders fit on one row, and Export and Crop are always reachable.
- **Clearer updates.** The update notice shows the version you have and the new one, saves your work before reloading and reopens your photo.

## 5 December 2026

- **Lens & perspective.** Correct distortion, chromatic aberration and lens vignetting, and straighten buildings with Upright or by hand.
- **Pick up where you left off.** Lightframes offers to continue your last session, and can back up your presets to a file.

## 2 December 2026

- **3D photo effect.** A new editor mode estimates depth on your device and previews parallax from the mouse, the phone's tilt or a gentle loop. Export a seamless MP4 or a small GIF in Instagram frames (1:1, 4:5, 9:16). The depth models are served by Lightframes. No uploads.

## 20 October 2026

- **Range masks.** Local adjustments can now be limited to a brightness range (darkest to brightest) and to a colour range, with a smoothness control. Useful for touching only the sky in a linear mask, or only the warm tones inside a brush stroke.
- **Smoother panels on phones.** Swipe down on the editing panel to fold it away and up to bring it back.
- **Gear recommendations and donations.** A "Buy me a coffee" button, plus a small, labelled space with photography gear picks (affiliate links). See [About](/about) for how the project is funded.
- **Demo video.** The start screen has a button to watch a short video of the editor in action.

## 19 October 2026

- **Background removal.** Find the subject automatically, on your device, and replace the background with transparency, a solid colour or a blur. A refine brush (keep / erase) fixes the edges of the cutout.
- **AI upscaling on export.** Enlarge photos 2× or 4× when exporting, using a model that runs in your browser.
- **Teeth whitening.** A new "Whiten" slider for local adjustments.
- **Nine new built-in looks:** B&W, B&W Noir, B&W Matte, Sepia, Selenium, Teal & Orange, Warm Film, Bright & Airy and Nordic. Presets now show as a grid of thumbnails rendered from your own photo.
- **Choose what to paste.** Pasting edits opens a dialog where you pick which settings to apply, so you can paste the colour without the crop.
- **Multi-file downloads as a ZIP.** Exporting several photos or carousel slides now gives you one ZIP instead of a burst of downloads.
- **Faster session saving.** Large RAW files are stored only once in your browser's storage, so saving after each edit stays quick.
- **New sample photos,** developed from the author's own RAW files.
- **Clearer interface.** Icons on the panel tabs, a progress indicator in the toolbar for long tasks, an "Add photos" placeholder in the empty filmstrip and a tooltip explaining the clipping toggle.
- **New address.** Lightframes now lives at [lightframes.si](https://www.lightframes.si).

## 18 October 2026

- **Remove objects with AI.** In the Retouch panel, mark something you don't want and an on-device AI model fills the area in from its surroundings.
- **Spot removal.** Heal and clone spots in the Retouch panel, with a shortcut (H) to show or hide the spot outlines.
- **Collage and carousel mode.** Build Instagram collages and seamless carousels that continue across slides, with ready-made layouts and a choice of slide shapes.
- **Built-in presets** to start from, and a before/after view toggle.
- **Install as an app.** Lightframes can be installed from the browser and works offline once loaded.
- **Try it without your own photos.** Sample photos to explore the editor, and a confirmation before clearing the workspace.
- **Better phone layout.** A cleaner toolbar and sidebar on small screens.

## 17 October 2026

- **Color and Effects panels.** Colour grading, vignette, grain, sharpening and noise reduction.
- **More local adjustments.** More mask types for local edits, and a white balance picker.
- **Export options.** Size presets (including Instagram sizes), quality, file naming and a text watermark.
- **Filmstrip filters.** Filter the photos in the filmstrip, with photo counts.
- **Crop with aspect ratios,** HSL colour mixer with hue, saturation and luminance per colour, and grouped sliders.
- **Touch support.** Pinch to zoom and pan, long-press to select in the filmstrip, and an overflow menu in the toolbar.
- **Editing workflow.** Undo/redo, before/after compare, crop / straighten / rotate, tone curve, histogram with clipping overlay, multi-select and sync edits, keyboard shortcuts, and your session restored after a page refresh.
- **Wider RAW support,** including Sony ARW files.
- **Presets:** HSL in presets, preset intensity, and `.cube` LUT import.

## 16 October 2026

- **First version.** A local photo editor in the browser: non-destructive sliders with a live preview, presets saved as JSON, copy/paste edits between photos, and JPEG export.
