import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

/**
 * Editable site content. Every entry lives under `src/content/<collection>/<lang>/`,
 * so the language comes from the folder and `key` ties translations together (hreflang).
 */

/** Keep "<lang>/<file>" as the id: the default would use the frontmatter `slug` and drop the language folder. */
const byPath = ({ entry }: { entry: string }) => entry.replace(/\.(mdx|md|json)$/, '')

const faqItem = z.object({ q: z.string(), a: z.string() })

/** SEO fields shared by every indexable entry. */
const seo = {
  /** <title> without the brand suffix; aim for ≤ 60 characters including " · Lightframes". */
  title: z.string(),
  /** Meta description, 140–160 characters. */
  description: z.string(),
  /** Same value across languages: pairs translations for hreflang. */
  key: z.string(),
  /** URL segment in this language. */
  slug: z.string(),
  /** Absolute path under /public for a page-specific Open Graph image (1200×630). */
  ogImage: z.string().optional(),
  noindex: z.boolean().default(false),
}

const tools = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tools', generateId: byPath }),
  schema: z.object({
    ...seo,
    h1: z.string(),
    /** One or two sentences under the H1: the direct answer to the search intent. */
    lead: z.string(),
    /** Short label for menus and cards. */
    label: z.string(),
    /** Card text on the landing and the tools index. */
    summary: z.string(),
    order: z.number(),
    /** Listed on the landing, in the footer and under "More tools". Narrow variants (one RAW format) set false. */
    featured: z.boolean().default(true),
    /** Target queries, for the SEO team's reference only (never rendered). */
    keywords: z.array(z.string()).default([]),
    steps: z.array(z.object({ name: z.string(), text: z.string() })).default([]),
    faq: z.array(faqItem).default([]),
    /** Two or three sentences under the hero: a direct answer, before the steps. */
    answer: z.string().optional(),
    /** Compact facts under `answer`. Only state what the editor code does. */
    facts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
    updated: z.coerce.date(),
  }),
})

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog', generateId: byPath }),
  schema: z.object({
    ...seo,
    h1: z.string().optional(),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    author: z.string().default('Lightframes'),
    tags: z.array(z.string()).default([]),
    /** Tool keys this post links to; rendered as "Try it" cards. */
    tools: z.array(z.string()).default([]),
    keywords: z.array(z.string()).default([]),
    /** Rendered as a FAQ block and FAQPage JSON-LD (same as tool pages). */
    faq: z.array(faqItem).default([]),
    draft: z.boolean().default(false),
  }),
})

/** Answer-first pages: pairwise comparisons and per-device guides. */
const answer = {
  ...seo,
  h1: z.string(),
  /** Two or three sentences: who should use which option. Rendered under the H1. */
  lead: z.string(),
  updated: z.coerce.date(),
  faq: z.array(faqItem).default([]),
  /** Order on the section index. */
  order: z.number().default(0),
}

const compare = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/compare', generateId: byPath }),
  schema: z.object(answer),
})

const platforms = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/platforms', generateId: byPath }),
  schema: z.object(answer),
})

/** Plain prose pages: about, legal, changelog. */
const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages', generateId: byPath }),
  schema: z.object({
    ...seo,
    h1: z.string(),
    updated: z.coerce.date(),
    schemaType: z.enum(['WebPage', 'AboutPage']).default('WebPage'),
  }),
})

/** One file per language: src/content/faq/<lang>.json → { items: [{ q, a }] }. */
const faq = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/faq', generateId: byPath }),
  schema: z.object({ items: z.array(faqItem) }),
})

export const collections = { tools, blog, pages, faq, compare, platforms }
