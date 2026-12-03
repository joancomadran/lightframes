---
key: parallax
slug: 3d-photo-effect
title: "3D Photo Effect Online Free (Parallax)"
description: "Turn a photo into a 3D parallax clip in your browser. Follow the mouse, a phone tilt or a gentle loop, then export an MP4 for Instagram. No uploads."
h1: "3D photo effect online, free in your browser"
lead: "Lightframes estimates the depth of the photo you are editing and moves it with your mouse, your phone's tilt or a gentle loop. Export a short seamless MP4 for Instagram. It is free, it runs on your device, and nothing is uploaded."
label: "3D photo"
summary: "Give one edited photo a depth parallax and export a short Instagram loop."
order: 11
keywords:
  - "3d photo effect online free"
  - "parallax photo effect"
  - "3d photo from 2d"
  - "instagram parallax video"
  - "depth photo no upload"
steps:
  - name: "Open a photo"
    text: "In the editor, open a JPEG, PNG, WebP, HEIC or camera RAW file, or start from a sample photo. Edit it first if you want the 3D preview to use those adjustments."
  - name: "Switch to 3D"
    text: "Choose 3D in the mode switch at the top. The current photo is rendered on your device and the depth model loads from Lightframes the first time."
  - name: "Choose how it moves"
    text: "Mouse follows the pointer. Tilt follows the phone; on iPhone, tap Allow motion. Loop plays a gentle automatic sway when you are not steering it."
  - name: "Set the export"
    text: "Pick an amplitude, a path (horizontal, circle or zoom), a length from 3 to 6 seconds, and a frame: 1:1, 4:5 or 9:16."
  - name: "Export the loop"
    text: "Export MP4 for a full-size clip, or GIF for a small preview of the same loop. The file downloads to your device. The original photo is left unchanged."
faq:
  - q: "Are my photos uploaded to make the 3D effect?"
    a: "No. Depth is estimated in your browser with WebGPU. The photo never leaves the device. The depth model is downloaded from Lightframes the first time you use the mode, and only the model file is fetched. No uploads."
  - q: "What can drive the parallax?"
    a: "Three options. Mouse follows the pointer over the photo. Tilt follows the device gyroscope; iPhone asks for permission when you tap Allow motion. Loop plays a slow automatic sway. You can switch among them without exporting."
  - q: "What does the exported loop contain?"
    a: "A seamless clip of 3 to 6 seconds. The path is horizontal, a circle or a zoom, and an amplitude slider sets how far it moves. Frames are 1:1 (1080×1080), 4:5 (1080×1350) and 9:16 (1080×1920). MP4 is the full-size file. GIF is a smaller preview of the same motion."
  - q: "Which browsers can run it?"
    a: "The preview needs WebGPU in a secure context (https, or localhost). Current Chrome, Edge and Safari support it; Firefox does on some desktops. Without WebGPU, or on a plain http page, the editor shows a message and every other tool still works. GPUs without 16-bit shaders use a smaller depth model that is also served by Lightframes."
  - q: "Whose depth model is this?"
    a: "The effect code is img-auto-parallax by Anthony Fu, MIT license. The primary depth model is Depth Anything V2 Small, Apache-2.0. The fallback is FastDepth, MIT. Notices are on the about page and in the model NOTICE file shipped with Lightframes."
updated: 2026-12-02
---

## What the 3D mode does

The mode uses the photo currently open in the editor, including the edits already applied. It estimates a depth map on your device, then shifts nearer parts more than farther parts. That is the parallax. You see it live before you export anything.

No uploads. The browser reads the file from your disk, runs the depth model locally, and writes the video on your device. The original file is not overwritten.

The model files are served from this site (`/models/`), not from a third-party CDN. They load the first time you open the mode with a photo, and they are not part of the first page download.

## Motion and export

**Mouse** tracks the pointer. **Tilt** tracks the phone. On iPhone the browser asks for motion access, and the button in the panel requests it from a tap. **Loop** keeps a gentle sway going when you are not steering the photo.

The export is a separate, seamless loop. **Horizontal** swings left and right. **Circle** orbits. **Zoom** eases in and back out to the same frame, so the clip can repeat. **Amplitude** sets the amount. **Duration** is 3 to 6 seconds. The frame covers the photo into an Instagram ratio: square, portrait 4:5, or story 9:16.

**Export MP4** writes an H.264 file when the browser can encode one. **Export GIF** writes a short, smaller preview of the same path. Use the MP4 when you want the full frame.

## What it does not do

- It does not upload the photo, and it does not send the depth map anywhere.
- It does not run without WebGPU or outside a secure page. The rest of the editor still opens, edits and exports.
- It applies to the photo on screen, not to a whole filmstrip in one click.
- The GIF is a preview, not a substitute for the MP4.

More answers about privacy, offline use and browsers are on the [FAQ page](/faq).
