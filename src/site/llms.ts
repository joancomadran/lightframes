import { SITE } from './config'
import { entryPath, getAnswers, getFaq, getPages, getPosts, getTools } from './content'
import { EDITOR_PATH, href } from './i18n'
import { xmpLanding, xmpLandingPath } from './xmpLanding'
import { freePresetsPack, freePresetsPackPath } from './freePresetsPack'

/** llms.txt (https://llmstxt.org): a plain summary of the site for AI assistants, built from the collections. */

const url = (path: string) => new URL(path, SITE.url).href

/** Editorial <!-- TODO --> notes, and MDX component markup, are for us, not for assistants. */
const stripComments = (markdown = '') =>
  markdown
    .replace(/[ \t]*<!--[\s\S]*?-->/g, '')
    .replace(/[ \t]*\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^[ \t]*import\s.+$/gm, '')
    .replace(/^[ \t]*<EditorCta\b[^>]*\/>[ \t]*$/gm, '')

const SUMMARY = `> Lightframes is a free, open-source (MIT) photo editor that runs entirely in the web browser. Photos are processed on the user's device with WebAssembly and Web Workers and are never uploaded. No account is needed. It edits camera RAW, JPEG, PNG, WebP and HEIC/HEIF files, supports custom presets (including XMP and .cube LUT import), copy/paste and batch edits, RAW-to-JPG conversion and batch export to JPEG/PNG/WebP, and on-device AI tools (background removal, object removal, upscaling). It is an installable PWA. Editing works offline once the app has loaded. Object removal downloads its model from Hugging Face the first time it is used; background removal, subject masks and upscaling download theirs from lightframes.si. In Chrome and Firefox, the first HEIC opened downloads its decoder from lightframes.si. Page visits are counted with cookieless Vercel Web Analytics. The site includes Amazon affiliate links that open Amazon only when clicked.`

const FACTS = [
  `- Editor: ${url(EDITOR_PATH)}`,
  '- Price: free. Funded by affiliate links, a few small ad spaces and optional donations.',
  `- Source code: ${SITE.github} (MIT license)`,
  `- Author: ${SITE.name} (${SITE.url})`,
  '- Languages: site in English and Spanish (/es/); the editor interface is in English.',
  '- Privacy: photos stay on the device and are never uploaded. Edits, presets and the session are stored in the browser. Visits use cookieless Vercel Web Analytics. The first use of object removal downloads MI-GAN from Hugging Face (that request shows your IP, like any download). Other AI models come from this site. Amazon affiliate links open Amazon only when clicked.',
  '- 3D photo effect: depth is estimated on device with Depth Anything V2 Small (Apache-2.0). GPUs without shader-f16 use FastDepth (MIT), also from this site. Both files are at /models/ on lightframes.si. The effect code is img-auto-parallax (MIT). No photo is uploaded, and the model is not fetched from a third-party CDN.',
]

export async function llmsTxt(): Promise<string> {
  const [tools, posts, postsEs, pages, toolsEs, compare, platforms, compareEs, platformsEs] = await Promise.all([
    getTools('en'),
    getPosts('en'),
    getPosts('es'),
    getPages('en'),
    getTools('es'),
    getAnswers('compare', 'en'),
    getAnswers('platforms', 'en'),
    getAnswers('compare', 'es'),
    getAnswers('platforms', 'es'),
  ])
  return [
    `# ${SITE.name}`,
    '',
    SUMMARY,
    '',
    ...FACTS,
    '',
    '## Key pages',
    '',
    `- [${xmpLanding.en.h1}](${url(xmpLandingPath.en)}): ${xmpLanding.en.lead}`,
    `- [${xmpLanding.es.h1}](${url(xmpLandingPath.es)}): ${xmpLanding.es.lead}`,
    `- [${freePresetsPack.en.h1}](${url(freePresetsPackPath.en)}): ${freePresetsPack.en.lead}`,
    `- [${freePresetsPack.es.h1}](${url(freePresetsPackPath.es)}): ${freePresetsPack.es.lead}`,
    `- [Home](${url(href('home', 'en'))}) / [Inicio](${url(href('home', 'es'))})`,
    `- [Editor](${url(EDITOR_PATH)})`,
    '',
    '## Tools',
    '',
    ...tools.map((tool) => `- [${tool.data.h1}](${url(entryPath(tool))}): ${tool.data.lead}`),
    '',
    '## Lightframes vs…',
    '',
    ...compare.map((page) => `- [${page.data.h1}](${url(entryPath(page))}): ${page.data.lead}`),
    ...compareEs.map((page) => `- [${page.data.h1}](${url(entryPath(page))}): ${page.data.lead}`),
    '',
    '### By device',
    '',
    ...platforms.map((page) => `- [${page.data.h1}](${url(entryPath(page))}): ${page.data.lead}`),
    ...platformsEs.map((page) => `- [${page.data.h1}](${url(entryPath(page))}): ${page.data.lead}`),
    '',
    '## Guides',
    '',
    ...posts.map((post) => `- [${post.data.h1 ?? post.data.title}](${url(entryPath(post))}): ${post.data.description}`),
    '',
    '### Guías en español',
    '',
    ...postsEs.map((post) => `- [${post.data.h1 ?? post.data.title}](${url(entryPath(post))}): ${post.data.description}`),
    '',
    '## Reference',
    '',
    `- [Frequently asked questions](${url(href('faq', 'en'))})`,
    ...pages.map((page) => `- [${page.data.h1}](${url(entryPath(page))}): ${page.data.description}`),
    `- [Full text for AI assistants](${url('/llms-full.txt')})`,
    '',
    '## Optional',
    '',
    `- [Español: inicio](${url(href('home', 'es'))})`,
    ...toolsEs.map((tool) => `- [${tool.data.h1}](${url(entryPath(tool))})`),
    '',
  ].join('\n')
}

/** Every tool page, guide and the FAQ as Markdown, for assistants that want the full text in one fetch. */
export async function llmsFullTxt(): Promise<string> {
  const [tools, posts, postsEs, faq, compare, platforms, compareEs, platformsEs] = await Promise.all([
    getTools('en'),
    getPosts('en'),
    getPosts('es'),
    getFaq('en'),
    getAnswers('compare', 'en'),
    getAnswers('platforms', 'en'),
    getAnswers('compare', 'es'),
    getAnswers('platforms', 'es'),
  ])
  const section = (title: string, path: string, lead: string, body = '') =>
    [`## ${title}`, '', `Source: ${url(path)}`, '', lead, '', body.trim(), ''].join('\n')
  return [
    `# ${SITE.name}`,
    '',
    SUMMARY,
    '',
    ...FACTS,
    '',
    ...tools.map((tool) =>
      section(
        tool.data.h1,
        entryPath(tool),
        tool.data.lead,
        [
          stripComments(tool.body),
          tool.data.steps.length ? `### Steps\n\n${tool.data.steps.map((s, i) => `${i + 1}. **${s.name}.** ${s.text}`).join('\n')}` : '',
          tool.data.faq.length ? `### Questions\n\n${tool.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : '',
        ].join('\n\n'),
      ),
    ),
    '## Lightframes vs…',
    '',
    ...compare.map((page) =>
      section(
        page.data.h1,
        entryPath(page),
        page.data.lead,
        [stripComments(page.body), page.data.faq.length ? `### Questions\n\n${page.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : ''].join('\n\n'),
      ),
    ),
    '### By device',
    '',
    ...platforms.map((page) =>
      section(
        page.data.h1,
        entryPath(page),
        page.data.lead,
        [stripComments(page.body), page.data.faq.length ? `### Questions\n\n${page.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : ''].join('\n\n'),
      ),
    ),
    ...compareEs.map((page) =>
      section(
        page.data.h1,
        entryPath(page),
        page.data.lead,
        [stripComments(page.body), page.data.faq.length ? `### Preguntas\n\n${page.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : ''].join('\n\n'),
      ),
    ),
    ...platformsEs.map((page) =>
      section(
        page.data.h1,
        entryPath(page),
        page.data.lead,
        [stripComments(page.body), page.data.faq.length ? `### Preguntas\n\n${page.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : ''].join('\n\n'),
      ),
    ),
    ...posts.map((post) => section(post.data.h1 ?? post.data.title, entryPath(post), post.data.description, stripComments(post.body))),
    ...postsEs.map((post) =>
      section(
        post.data.h1 ?? post.data.title,
        entryPath(post),
        post.data.description,
        [
          stripComments(post.body),
          post.data.faq.length ? `### Preguntas\n\n${post.data.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}` : '',
        ].join('\n\n'),
      ),
    ),
    section(
      xmpLanding.en.h1,
      xmpLandingPath.en,
      xmpLanding.en.lead,
      [
        xmpLanding.en.trademark,
        `### ${xmpLanding.en.stepsTitle}\n\n${xmpLanding.en.steps.map((s, i) => `${i + 1}. **${s.name}.** ${s.text}`).join('\n')}`,
        `### ${xmpLanding.en.tableTitle}\n\n${xmpLanding.en.supportedRows.map((r) => `- ${r.setting}: ${r.supported ? 'imported' : 'not imported'}${r.notes ? ` (${r.notes})` : ''}`).join('\n')}`,
        `${xmpLanding.en.linuxBridge.before}${xmpLanding.en.linuxBridge.label}${xmpLanding.en.linuxBridge.after}`,
        `### Questions\n\n${xmpLanding.en.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}`,
      ].join('\n\n'),
    ),
    section(
      freePresetsPack.en.h1,
      freePresetsPackPath.en,
      freePresetsPack.en.lead,
      [
        freePresetsPack.en.license,
        `### ${freePresetsPack.en.howTitle}\n\n${freePresetsPack.en.how.map((s, i) => `${i + 1}. **${s.name}.** ${s.text}`).join('\n')}`,
        `### Questions\n\n${freePresetsPack.en.faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}`,
      ].join('\n\n'),
    ),
    section('Frequently asked questions', href('faq', 'en'), '', faq.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')),
  ].join('\n')
}
