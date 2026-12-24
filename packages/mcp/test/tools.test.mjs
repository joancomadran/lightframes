import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { PRIVACY_WARNING } from '../src/privacy.ts'
import { installCanvasPolyfill } from '../src/polyfill.ts'
import { LightframesTools } from '../src/tools.ts'

installCanvasPolyfill()

const sample = fileURLToPath(new URL('../../../public/samples/pagoda.jpg', import.meta.url))

function parse(result) {
  const texts = result.content.filter((block) => block.type === 'text').map((block) => block.text)
  const jsonText = texts.find((text) => text.trim().startsWith('{')) ?? texts.at(-1)
  return { texts, json: jsonText?.trim().startsWith('{') ? JSON.parse(jsonText) : null }
}

test('first tool result of a session includes the privacy warning', async () => {
  const tools = new LightframesTools()
  const first = await tools.listPresets()
  assert.equal(first.content[0].text, PRIVACY_WARNING)
  const second = await tools.listPresets()
  assert.notEqual(second.content[0].text, PRIVACY_WARNING)
})

test('open, auto_edit, preset, undo and export stay in memory until export', async () => {
  const tools = new LightframesTools()
  const opened = parse(await tools.openImage(sample))
  assert.equal(opened.json.opened[0].id, 'img_1')

  const auto = parse(await tools.autoEdit())
  assert.notEqual(auto.json.edits.exposure, 0)

  const autoExposure = auto.json.edits.exposure
  const preset = parse(await tools.applyPreset({ id: 'vintage', intensity: 80 }))
  assert.equal(preset.json.preset.id, 'builtin:vintage')
  assert.equal(preset.json.preset.stacked, true)
  assert.ok(
    Math.abs(preset.json.edits.exposure - (autoExposure + 0.35 * 0.8)) < 0.02,
    `stacked vintage should keep auto exposure, got ${preset.json.edits.exposure} from ${autoExposure}`,
  )

  const undone = parse(await tools.undo())
  assert.equal(undone.json.undoDepth, 1)

  const dir = await mkdtemp(join(tmpdir(), 'lf-export-'))
  const out = join(dir, 'out.jpg')
  const exported = parse(await tools.exportImage({ path: out, format: 'jpeg', quality: 85 }))
  assert.equal(exported.json.exported.path, out)
  assert.ok(exported.json.exported.width > 100)
})

test('preview returns MCP image content unless disabled', async () => {
  const tools = new LightframesTools()
  await tools.openImage(sample)
  const preview = await tools.preview()
  const image = preview.content.find((block) => block.type === 'image')
  assert.ok(image)
  assert.equal(image.mimeType, 'image/jpeg')
  assert.ok(image.data.length > 100)

  const previous = process.env.LIGHTFRAMES_MCP_NO_PREVIEW
  process.env.LIGHTFRAMES_MCP_NO_PREVIEW = '1'
  try {
    const blocked = await tools.preview()
    assert.equal(blocked.isError, true)
    assert.match(blocked.content.map((b) => b.text).join('\n'), /LIGHTFRAMES_MCP_NO_PREVIEW/)
  } finally {
    if (previous === undefined) delete process.env.LIGHTFRAMES_MCP_NO_PREVIEW
    else process.env.LIGHTFRAMES_MCP_NO_PREVIEW = previous
  }
})

test('RAW open returns a not-supported error', async () => {
  const tools = new LightframesTools()
  const dir = await mkdtemp(join(tmpdir(), 'lf-raw-'))
  const path = join(dir, 'shot.nef')
  await writeFile(path, 'not a real raw')
  const result = await tools.openImage(path)
  assert.equal(result.isError, true)
  assert.match(result.content.map((b) => b.text).join('\n'), /RAW files are not supported yet/)
})
