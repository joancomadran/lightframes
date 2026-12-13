import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { translateUi } from '../src/lib/uiText.ts'
import { UI_TEXT_ES } from '../src/lib/uiText.es.ts'
import { ASPECT_PRESETS, EDIT_SLIDERS, GRADE_ZONES, HSL_CHANNELS } from '../src/types/edits.ts'
import { COLLAGE_ASPECTS, COLLAGE_LAYOUTS } from '../src/lib/collage.ts'
import { CAROUSEL_TEMPLATES } from '../src/lib/carousel.ts'
import { PASTE_GROUPS } from '../src/lib/pasteEdits.ts'
import { GEAR, SLOT_ADS, isHouseAd } from '../src/lib/affiliate.ts'
import { BUILTIN_PRESETS } from '../src/lib/builtinPresets.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const src = join(root, 'src')

/** Parked test page and the marketing site: not part of the editor's UI. */
const SKIP = [/^components\/DenoiseLab\.tsx$/, /^pages\/lab\//, /^site\//]

function sourceFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path))
    else if (/\.tsx?$/.test(name)) out.push(path)
  }
  return out
}

const files = sourceFiles(src).filter((path) => !SKIP.some((re) => re.test(relative(src, path))))
const read = (path) => readFileSync(join(src, path), 'utf8')

const unquote = (text) => text.replace(/\\(.)/g, '$1')

/** Every string literal passed straight to t('…'), across lines. */
function tLiterals(code) {
  const found = []
  for (const m of code.matchAll(/\bt\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1\s*,?\s*\)/g)) found.push(unquote(m[2]))
  return found
}

/** Only strings with words need a translation: "1:1", "16:9" and arrows do not. */
const hasWords = (text) => /[A-Za-z]/.test(text)

/** The body of `const NAME … = …` up to the first line that closes it at column 0. */
function constBody(code, name) {
  const start = code.search(new RegExp(`const ${name}\\b`))
  assert.ok(start >= 0, `const ${name} not found`)
  const end = code.indexOf('\n}', start)
  const endArray = code.indexOf('\n]', start)
  const stops = [end, endArray, code.indexOf('}\n', start)].filter((i) => i > start)
  return code.slice(start, Math.min(...stops) + 2)
}

const quoted = (code) => [...code.matchAll(/'((?:\\.|[^'\\])*)'/g)].map((m) => unquote(m[1]))
const props = (code, keys) =>
  [...code.matchAll(new RegExp(`\\b(?:${keys.join('|')}):\\s*'((?:\\\\.|[^'\\\\])*)'`, 'g'))].map((m) => unquote(m[1]))

/** Labels kept as English data next to the code and translated where they are rendered. */
function dataLabels() {
  const labels = [
    ...EDIT_SLIDERS.map((s) => s.label),
    ...HSL_CHANNELS.map((c) => c.label),
    ...GRADE_ZONES.map((z) => z.label),
    ...ASPECT_PRESETS.map((a) => a.label),
    ...Object.values(COLLAGE_LAYOUTS).flatMap((layouts) => layouts.map((l) => l.label)),
    ...COLLAGE_ASPECTS.flatMap((a) => [a.label, a.hint]),
    ...CAROUSEL_TEMPLATES.flatMap((t) => [t.label, t.hint]),
    ...PASTE_GROUPS.map((g) => g.label),
    ...GEAR.flatMap((g) => [g.title, ...g.items.flatMap((item) => [item.title, item.detail])]),
    ...Object.values(SLOT_ADS).flatMap((slot) =>
      slot.entries.filter((e) => !isHouseAd(e)).flatMap((e) => [e.title, e.detail, e.cta]),
    ),
    ...BUILTIN_PRESETS.map((p) => p.name),
  ]
  // Option lists defined inside components.
  const local = {
    'App.tsx': (code) => props(code, ['name']),
    'components/BackgroundPanel.tsx': (code) => props(code, ['label', 'hint']),
    'components/ColorPanel.tsx': (code) => quoted(constBody(code, 'ZONE_LABELS')).filter((s) => /^[A-Z]/.test(s)),
    'components/CropPanel.tsx': (code) => quoted(constBody(code, 'ASPECT_LABELS')).filter((s) => /^[A-Z]/.test(s)),
    'components/HealPanel.tsx': (code) => props(code, ['label', 'hint']),
    'components/HslPanel.tsx': (code) => props(code, ['label']),
    'components/InstallButton.tsx': (code) => quoted(constBody(code, 'MANUAL_STEPS')).filter((s) => s.includes(' ')),
    'components/LiquifyPanel.tsx': (code) => [
      ...props(code, ['label', 'hint']),
      ...quoted(constBody(code, 'HINTS')).filter((s) => s.includes(' ')),
    ],
    'components/LocalAdjustPanel.tsx': (code) => [
      ...props(code, ['label', 'hint']),
      ...quoted(constBody(code, 'TYPE_LABEL')).filter((s) => /^[A-Z]/.test(s)),
      ...quoted(constBody(code, 'HUE_NAMES')),
    ],
    'components/ShortcutsDialog.tsx': (code) => {
      const body = constBody(code, 'SECTIONS')
      const descriptions = [...body.matchAll(/\[\s*(?:'[^']*'|`[^`]*`|'\\\\')\s*,\s*'([^']*)'\s*\]/g)].map((m) => m[1])
      return [...props(body, ['title']), ...descriptions]
    },
    'components/StudioShared.tsx': (code) =>
      [...code.matchAll(/\['(?:collage|carousel)',\s*'([^']*)',\s*'([^']*)'\]/g)].flatMap((m) => [m[1], m[2]]),
    'components/ToneCurvePanel.tsx': (code) => props(code, ['label']),
  }
  for (const [file, pick] of Object.entries(local)) labels.push(...pick(read(file)))
  return labels.filter(hasWords)
}

/**
 * Shortcut key combos go through t() too, but only a few have words to translate
 * ("Alt + hold"); the rest ("⌘ Z", "Del") stay as they are.
 */
function keyCombos() {
  const body = constBody(read('components/ShortcutsDialog.tsx'), 'SECTIONS')
  return [...body.matchAll(/\[\s*'([^']*)'\s*,\s*'[^']*'\s*\]/g)].map((m) => m[1])
}

const literals = [...new Set(files.flatMap((path) => tLiterals(readFileSync(path, 'utf8'))))]
const required = new Set([...literals, ...dataLabels()])
const known = new Set([...required, ...keyCombos()])

test('t() finds literal keys across files and lines', () => {
  assert.ok(literals.includes('Exposure') || required.has('Exposure'))
  assert.ok(literals.includes('Auto'))
  assert.ok(literals.length > 150, `only ${literals.length} t() literals found`)
})

test('every editor label has a Spanish entry', () => {
  const missing = [...required].filter((key) => !(key in UI_TEXT_ES))
  assert.deepEqual(missing, [], `missing Spanish for:\n${missing.join('\n')}`)
})

test('the Spanish table has no unused keys', () => {
  const unused = Object.keys(UI_TEXT_ES).filter((key) => !known.has(key))
  assert.deepEqual(unused, [], `unused Spanish keys:\n${unused.join('\n')}`)
})

test('Spanish entries are filled in and keep their placeholders', () => {
  for (const [key, value] of Object.entries(UI_TEXT_ES)) {
    assert.ok(value.trim(), `empty Spanish for ${key}`)
    const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort()
    assert.deepEqual(holes(value), holes(key), `placeholders differ for ${key}`)
    assert.equal(value.includes('\u2014'), false, `em dash in Spanish for ${key}`)
  }
})

test('English text passes through unchanged', () => {
  for (const key of ['Exposure', 'Dehaze', 'Reset', 'Slide {n}', 'Not a key at all']) {
    assert.equal(translateUi('en', key), key)
  }
  assert.equal(translateUi('es', 'Exposure'), 'Exposición')
  assert.equal(translateUi('es', 'Highlights'), 'Iluminaciones')
  assert.equal(translateUi('es', 'Dehaze'), 'Neblina')
  assert.equal(translateUi('es', 'Not a key at all'), 'Not a key at all')
})
