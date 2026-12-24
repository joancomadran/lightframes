import assert from 'node:assert/strict'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = join(here, '..')
const sample = join(pkg, '../../public/samples/twelve-apostles.jpg')
const artifacts = process.env.LIGHTFRAMES_MCP_ARTIFACTS || join(pkg, 'test-output')

function textOf(result) {
  return result.content.filter((block) => block.type === 'text').map((block) => block.text).join('\n')
}

test('stdio client can open, auto_edit, apply_preset and export', async () => {
  await mkdir(artifacts, { recursive: true })
  const work = join(artifacts, 'e2e-work')
  await mkdir(work, { recursive: true })
  const input = join(work, 'original.jpg')
  const output = join(work, 'auto-preset.jpg')
  await copyFile(sample, input)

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
    await call('apply_preset', { id: 'builtin:warm-film', intensity: 70 })
    await call('export', { path: output, format: 'jpeg', quality: 90 })

    const before = await sharp(input).rotate().resize(640, 640, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
    const after = await sharp(output).resize(640, 640, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()
    await writeFile(join(artifacts, 'e2e_before.jpg'), before)
    await writeFile(join(artifacts, 'e2e_after_auto_preset.jpg'), after)

    const beforeRaw = await sharp(before).raw().toBuffer()
    const afterRaw = await sharp(after).raw().toBuffer()
    assert.equal(beforeRaw.length, afterRaw.length)
    let diff = 0
    for (let i = 0; i < beforeRaw.length; i++) diff += Math.abs(beforeRaw[i] - afterRaw[i])
    assert.ok(diff / beforeRaw.length > 2, 'export should differ from the original')

    const exported = await readFile(output)
    assert.equal(exported[0], 0xff)
  } finally {
    await client.close()
    await writeFile(join(artifacts, 'mcp_session_transcript.log'), transcript.join('\n'))
  }
})
