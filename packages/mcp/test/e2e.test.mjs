import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = join(here, '..')
const sample = join(pkg, '../../public/samples/twelve-apostles.jpg')

async function meanLuminance(path) {
  const { data, info } = await sharp(path).rotate().resize(320, 320, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true })
  let sum = 0
  const pixels = info.width * info.height
  for (let i = 0; i < data.length; i += info.channels) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
  }
  return sum / pixels
}
const artifacts = process.env.LIGHTFRAMES_MCP_ARTIFACTS || join(pkg, 'test-output')

function textOf(result) {
  return result.content.filter((block) => block.type === 'text').map((block) => block.text).join('\n')
}

test('stdio client can open, auto_edit, apply_preset and export', async () => {
  await mkdir(artifacts, { recursive: true })
  const work = join(artifacts, 'e2e-work')
  await mkdir(work, { recursive: true })
  const input = join(work, 'original.jpg')
  const afterAuto = join(work, 'after-auto.jpg')
  const output = join(work, 'auto-preset.jpg')
  await sharp(sample).modulate({ brightness: 0.35 }).jpeg({ quality: 90 }).toFile(input)

  const transcript = []
  const log = (line) => transcript.push(line)

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(pkg, 'dist/index.js')],
    stderr: 'pipe',
  })
  const client = new Client({ name: 'lightframes-mcp-e2e', version: '0.1.0' })
  await client.connect(transport)

  try {
    const instructions = client.getInstructions() ?? ''
    log(`initialize instructions:\n${instructions}\n`)
    assert.match(instructions, /Preview images are returned to the connected AI client/)
    assert.doesNotMatch(instructions, /100% private/)

    const listed = await client.listTools()
    const names = listed.tools.map((tool) => tool.name).sort()
    log(`tools/list: ${names.join(', ')}\n`)
    for (const name of [
      'open_image',
      'get_stats',
      'preview',
      'auto_edit',
      'apply_adjustments',
      'apply_preset',
      'list_presets',
      'undo',
      'batch_apply',
      'export',
    ]) {
      assert.ok(names.includes(name), `missing tool ${name}`)
    }

    async function call(name, args = {}) {
      const result = await client.callTool({ name, arguments: args })
      log(`>>> ${name} ${JSON.stringify(args)}`)
      for (const block of result.content) {
        if (block.type === 'text') log(block.text)
        if (block.type === 'image') log(`[image ${block.mimeType} ${block.data.length} base64 chars]`)
      }
      log(`isError=${Boolean(result.isError)}\n`)
      assert.equal(result.isError ?? false, false, textOf(result))
      return result
    }

    const opened = await call('open_image', { path: input })
    assert.match(textOf(opened), /Preview images are returned to the connected AI client/)

    await call('get_stats', {})
    await call('preview', {})
    await call('auto_edit', {})
    await call('export', { path: afterAuto, format: 'jpeg', quality: 90 })
    await call('apply_preset', { id: 'builtin:vintage', intensity: 80 })
    await call('export', { path: output, format: 'jpeg', quality: 90 })

    const before = await sharp(input).rotate().resize(640, 640, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
    const auto = await sharp(afterAuto).resize(640, 640, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
    const after = await sharp(output).resize(640, 640, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
    await writeFile(join(artifacts, 'review_underexposed_before.jpg'), before)
    await writeFile(join(artifacts, 'review_after_auto_edit.jpg'), auto)
    await writeFile(join(artifacts, 'review_after_auto_and_vintage.jpg'), after)

    const beforeLum = await meanLuminance(input)
    const autoLum = await meanLuminance(afterAuto)
    const presetLum = await meanLuminance(output)
    assert.ok(autoLum > beforeLum + 15, `auto_edit should lift luminance, ${beforeLum} -> ${autoLum}`)
    assert.ok(Math.abs(presetLum - autoLum) > 2, `stacked vintage should still change the auto result, ${autoLum} -> ${presetLum}`)

    const tileW = 420
    const tileH = 300
    const label = (text, left) => ({
      input: Buffer.from(
        `<svg width="${tileW}" height="36"><rect width="100%" height="100%" fill="#111111"/><text x="16" y="24" fill="#f2f2f2" font-size="18" font-family="sans-serif">${text}</text></svg>`,
      ),
      left,
      top: 0,
    })
    const side = await sharp({
      create: { width: tileW * 3, height: tileH + 36, channels: 3, background: '#111111' },
    })
      .composite([
        label('Before', 0),
        label('After auto_edit', tileW),
        label('Auto + vintage 80', tileW * 2),
        { input: await sharp(before).resize(tileW, tileH, { fit: 'contain', background: '#111111' }).jpeg().toBuffer(), left: 0, top: 36 },
        { input: await sharp(auto).resize(tileW, tileH, { fit: 'contain', background: '#111111' }).jpeg().toBuffer(), left: tileW, top: 36 },
        { input: await sharp(after).resize(tileW, tileH, { fit: 'contain', background: '#111111' }).jpeg().toBuffer(), left: tileW * 2, top: 36 },
      ])
      .jpeg({ quality: 88 })
      .toBuffer()
    await writeFile(join(artifacts, 'review_side_by_side.jpg'), side)

    const exported = await readFile(output)
    assert.equal(exported[0], 0xff)
  } finally {
    await client.close()
    await writeFile(join(artifacts, 'mcp_session_transcript.log'), transcript.join('\n'))
  }
})
