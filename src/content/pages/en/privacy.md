---
key: privacy
slug: privacy
title: "Privacy policy"
description: "How Lightframes handles your data: photos are edited locally in your browser and never uploaded. What the hosting, fonts and AI downloads involve."
h1: "Privacy policy"
updated: 2027-01-02
schemaType: WebPage
---

## In short

- **Your photos never leave your device.** Lightframes opens, decodes and edits images inside your browser (WebAssembly and Web Workers). Nothing is uploaded to us or to anyone else, and we cannot see your photos or your edits.
- There is **no account and no login**. The free editor does not ask for an email. If you choose the optional welcome signup, we store the email you give in Resend to send the welcome pack, a Creator discount and news when new packs ship. You can unsubscribe anytime. If you buy Creator, Polar takes the payment and we use the email from that purchase to send your license key, as described below.
- **Object removal and AI noise reduction** download their AI models from Hugging Face the first time you use them; your photos never leave your device. That download shows Hugging Face your IP address, as any download does. Background removal, subject masks, upscaling and the 3D photo effect download their models from lightframes.si, not from another host.
- Like any website, visiting Lightframes sends some technical data (mainly your IP address) to the hosting provider. Page visits are counted with Vercel Web Analytics, which does not use cookies and does not receive your photos. This policy explains each case.

## Who is responsible for your data

The data controller for this website (https://www.lightframes.si) is:

- **Name:** Joan Comadran, an individual based in Spain
- **Contact:** direct message on X to [@dev_coma](https://x.com/dev_coma)

We have not appointed a Data Protection Officer, as we are not required to do so. <!-- TODO legal review: confirm no DPO is required. -->

## What happens to your photos and edits

Lightframes is an in-browser photo editor. When you open a photo:

- The file is read and processed **locally**, on your device. It is not sent to any server.
- To restore your work after a reload, the editor keeps a copy of the open photos, together with their names, edits, ratings and flags, in your browser's **IndexedDB** storage.
- Your presets are stored in IndexedDB as well, with a backup copy in your browser's **localStorage**. A few interface preferences (filmstrip layout, preview background, which edit groups to paste) are kept in localStorage.
- If you activate a **Creator key**, it is checked on your device and kept in localStorage. It holds no name or email, and it is never sent to us or anyone else.
- A **service worker** caches the application so it can work offline.

This information stays in your browser. **We never receive it**, so we do not process it as personal data on our side. You can delete it at any time by removing the photos from the editor or by clearing this site's data in your browser settings. The Cookie policy lists every item stored on your device.

### AI tools

The AI features (background removal, subject masks, upscaling, noise reduction, the 3D photo effect and object removal) also run entirely on your device. They need a model file, which is downloaded the first time you use each tool and then kept in your browser's Cache Storage:

- **Object removal** downloads its AI model (MI-GAN) from Hugging Face (huggingface.co) the first time you use it; your photos never leave your device. That request, like any download, reveals your IP address, browser type, and the time of the request to Hugging Face, Inc. Only the model file is fetched. Hugging Face processes that data under its own privacy policy (https://huggingface.co/privacy).
- **AI noise reduction** downloads its model (SCUNet) from Hugging Face (huggingface.co) the first time you preview or export with it, under the same terms as object removal. Only the model file is fetched; the photo is denoised on your device.
- **Background removal, subject masks, upscaling and the 3D photo effect** download their models (IS-Net, Real-ESRGAN, Depth Anything V2 Small and FastDepth) from lightframes.si. No other AI feature fetches a model from an external host. The 3D effect does not upload the photo.

<!-- TODO legal review: consider self-hosting the MI-GAN model under /models/ to avoid this request to a third party. -->

## Data we (or our providers) do process

### 1. Hosting and server logs

- **What:** IP address, date and time of the request, requested URL, referring page, browser and operating system (user agent), and the response status.
- **Why:** to deliver the website, keep it secure and diagnose errors.
- **Legal basis:** our legitimate interest in operating a secure, working website (art. 6(1)(f) GDPR).
- **Who:** our hosting provider, Vercel Inc. (USA), acting as data processor.
- **How long:** as long as Vercel keeps its logs for our plan, under Vercel's own retention periods. <!-- TODO legal review: confirm Vercel's log retention for the current plan. -->

### 2. Visitor statistics (Vercel Web Analytics)

- **What:** pages visited, referring page, approximate country, browser, operating system and device type.
- **Why:** to know, in aggregate, how many people use the site and which pages are useful.
- **How it works:** according to Vercel, Web Analytics does not use cookies, does not build cross-site profiles, and counts visits using a short-lived identifier derived from the request that is not kept beyond a short period. We only see aggregated statistics; we cannot identify individual visitors.
- **Custom events:** the editor also sends anonymous event names such as `editor_opened`, `photo_loaded`, `export_completed`, `preset_applied` and `free_pack_download`, plus anonymous feature-usage events (`tool_used`, `ai_feature_started`, `ai_feature_completed`) and error events (`photo_load_failed`, `export_failed`, `ai_feature_failed`). Properties are coarse and low-cardinality, such as an export format, a file type (for example “raw”, “jpeg”, or an extension such as “cr3”), a tool name, an on-device AI feature, or a short failure reason. These events never include file names, image content, EXIF, file sizes, user or session identifiers, or anything that identifies you.
- **Legal basis:** our legitimate interest in understanding, in aggregate, how the site is used (art. 6(1)(f) GDPR).
- **Who:** Vercel Inc., acting as data processor.

<!-- TODO legal review: verify the current Vercel Web Analytics privacy documentation (identifier, retention, whether anything is stored on the device) and confirm that no consent is needed under art. 22.2 LSSI-CE. -->

### 3. Web fonts

The site's typefaces are served from lightframes.si itself. Displaying them sends no request to Google Fonts or any other third party.

### 4. When you contact us

There is no general contact form. If you send us a direct message on X ([@dev_coma](https://x.com/dev_coma)), we will use your X username and the content of your message only to reply to you. That message is also processed by X Corp. under its own terms and privacy policy. The legal basis is your request itself and our legitimate interest in answering it (art. 6(1)(f) GDPR). We keep the conversation for as long as needed to deal with it and no longer, unless a longer period is required by law.

If you open an issue or a discussion on GitHub (https://github.com/joancomadran/lightframes), that content is **public** and is processed by GitHub, Inc. under its own terms and privacy policy.

### 5. Buying Creator

Lightframes Creator is an optional one-time purchase of 29 EUR. Payment is handled by Polar, which acts as merchant of record.

- **What:** Polar collects the payment details and the email you enter at checkout. Polar then notifies our server, and we use that email only to send your Creator license key from support@lightframes.si through Resend. The key itself holds no name or email.
- **Why:** to deliver the key you paid for and to answer a reply about that purchase.
- **What this does not include:** photos, edits, or EXIF. Original photos never leave your device. The key is checked in your browser and is not sent back to us when you activate it.
- **Who:** Polar (payment) and Resend (email), acting as processors or, in Polar's case, as merchant of record under their own terms.
- **Legal basis:** performance of the purchase (art. 6(1)(b) GDPR).
- **How long:** as long as needed to deliver the key and deal with a support request about that purchase, unless a longer period is required by law.
- **Deletion:** send a direct message on X to [@dev_coma](https://x.com/dev_coma), or reply to the license email.

If you joined the earlier Creator waitlist, we may still hold the email you gave us until you ask us to delete it.

### 6. Optional welcome emails

You can leave an email to receive a free welcome pack, a 5 € Creator discount and a note when new packs ship. This is optional.

- **What:** the email address you type, and the fact that you agreed to these messages. We do not receive your photos, edits or EXIF. Photos still never leave your device.
- **Why:** to send the welcome pack key, the discount code, two short follow-up emails, and news when new packs ship.
- **Who:** Resend, acting as processor. The address is stored in Resend, in the Lightframes welcome segment.
- **Legal basis:** your consent (art. 6(1)(a) GDPR). The form asks for that consent with a checkbox.
- **How long:** until you unsubscribe or ask us to delete the address.
- **Unsubscribe:** every welcome email has an unsubscribe link. You can also send a direct message on X to [@dev_coma](https://x.com/dev_coma).

## Donations and external sites

- **Donations.** The "Buy me a coffee" button links to https://buymeacoffee.com/devcoma. If you donate, the payment is handled by Buy Me a Coffee and its payment providers under their own terms. We may receive your name or the message you choose to leave, and we use it only to manage and acknowledge the donation. <!-- TODO legal review: confirm what data Buy Me a Coffee shares with the creator and the retention needed for tax purposes. -->
- **Other links** (GitHub, model sources, etc.) take you to websites with their own privacy policies, which we do not control.

## Advertising

The site shows **no ads**: no advertising network is active and no advertising cookies are set.

<!-- TODO legal review: rewrite this section if and when an ad network is enabled. -->
If we enable an advertising service in the future (for example, Google AdSense), we will update this policy and the Cookie policy beforehand, and a consent management platform will ask for your consent before any non-essential cookie or similar technology is used. You will be able to refuse or withdraw consent as easily as you gave it.

## International transfers

Some of the providers above are based in the United States (Vercel, Resend, Polar, Hugging Face and, if you message us there, X). Where personal data is transferred outside the European Economic Area, the transfer relies on the European Commission's adequacy decision for the EU-US Data Privacy Framework, for providers certified under it, or on the Standard Contractual Clauses approved by the Commission.

<!-- TODO legal review: confirm the DPF certification or SCCs for each provider (Vercel, Hugging Face, X). -->

## Recipients

We do not sell, rent or share your data with anyone for their own purposes. Apart from the providers named above, data will only be disclosed where required by law (for example, at the request of a court or public authority).

## Your rights

You can exercise your rights of **access, rectification, erasure, objection, restriction of processing and data portability** by sending a direct message on X to [@dev_coma](https://x.com/dev_coma). Please tell us which right you want to exercise; we may ask for information to verify your identity if needed. We will reply within one month.

Bear in mind that we hold very little data that can be linked to you: your photos, edits and presets are only on your own device, and you can delete them yourself at any time. If you bought Creator, we use the email from that purchase to send the key, and you can ask us to delete it. If you joined the earlier waitlist, we may still hold that email until you ask us to delete it.

If you believe your data has not been handled properly, you can lodge a complaint with the Spanish Data Protection Agency (Agencia Española de Protección de Datos, https://www.aepd.es) or with the supervisory authority of your country.

## Children

Lightframes does not knowingly collect personal data from children. Under Spanish law, people under 14 may not consent to the processing of their data by themselves.

## Security

The site is served over HTTPS only. Because your photos are processed and stored locally, their security also depends on your device: if you share your computer, remember that the editor keeps your open photos until you remove them or clear the site's data.

## No automated decisions

We do not make automated decisions or create profiles that produce legal or similarly significant effects on you.

## Changes to this policy

We may update this policy when the site changes (for example, if we self-host fonts or enable advertising). The date at the top shows the latest version. If a change is significant, we will make it visible on the site.
