#!/usr/bin/env node
/** Scripted MCP client session used to produce a human-readable transcript. */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = join(here, '..')
const artifacts = process.env.LIGHTFRAMES_MCP_ARTIFACTS || join(pkg, 'test-output')
const sample = join(pkg, '../../public/samples/twelve-apostles.jpg')

await mkdir(artifacts, { recursive: true })
const work = join(artifacts, 'transcript-work')
await mkdir(work, { recursive: true })
const input = join(work, 'original.jpg')
const output = join(work, 'export.jpg')
await sharp(sample).modulate({ brightness: 0.35 }).jpeg({ quality: 90 }).toFile(input)

const lines = []
const log = (line) => {
  lines.push(line)
  console.error(line)
}

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(pkg, 'dist/index.js')],
  stderr: 'pipe',
})
const client = new Client({ name: 'lightframes-mcp-transcript', version: '0.1.0' })
await client.connect(transport)
log(`instructions: ${client.getInstructions()}`)

const tools = await client.listTools()
log(`tools: ${tools.tools.map((tool) => tool.name).join(', ')}`)

async function call(name, args = {}) {
  const result = await client.callTool({ name, arguments: args })
  log(`\n=== ${name} ${JSON.stringify(args)} ===`)
  for (const block of result.content) {
    if (block.type === 'text') log(block.text)
    else if (block.type === 'image') log(`[image ${block.mimeType}, ${block.data.length} base64 chars]`)
  }
  if (result.isError) log('ERROR')
}

await call('list_presets')
await call('open_image', { path: input })
await call('get_stats')
await call('preview')
await call('auto_edit')
await call('apply_adjustments', { contrast: 12, vibrance: 18 })
await call('apply_preset', { id: 'builtin:vintage', intensity: 80 })
await call('undo')
await call('batch_apply', { auto_edit: true, preset: { id: 'builtin:nordic', intensity: 50 } })
await call('export', { path: output, format: 'jpeg', quality: 90 })
await call('open_image', { path: join(work, 'missing.cr2') })

await client.close()
await writeFile(join(artifacts, 'mcp_scripted_session.log'), lines.join('\n'))
