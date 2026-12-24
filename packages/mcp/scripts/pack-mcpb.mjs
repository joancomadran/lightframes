#!/usr/bin/env node
/**
 * Build Claude Desktop .mcpb bundles for macOS arm64 and Windows x64.
 * Native addons (sharp, @napi-rs/canvas) are platform-specific, so each
 * archive vendors the matching optional packages via npm --os/--cpu.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = dirname(fileURLToPath(import.meta.url))
const pkg = join(root, '..')
const repo = join(pkg, '../..')
const outDir = join(pkg, 'dist-mcpb')

const targets = [
  {
    id: 'darwin-arm64',
    os: 'darwin',
    cpu: 'arm64',
    manifest: 'mcpb/manifest.darwin-arm64.json',
    natives: ['@img/sharp-darwin-arm64', '@napi-rs/canvas-darwin-arm64'],
  },
  {
    id: 'win32-x64',
    os: 'win32',
    cpu: 'x64',
    manifest: 'mcpb/manifest.win32-x64.json',
    natives: ['@img/sharp-win32-x64', '@napi-rs/canvas-win32-x64-msvc'],
  },
]

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with ${result.status}`)
  }
}

async function writeIcon(dest) {
  const source = join(repo, 'public/apple-touch-icon.png')
  await sharp(source).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(dest)
}

function zipBundle(stage, outfile) {
  if (existsSync(outfile)) rmSync(outfile)
  const zip = spawnSync('zip', ['-r', '-q', outfile, '.'], { cwd: stage, encoding: 'utf8' })
  if (zip.status !== 0) {
    throw new Error(`zip failed: ${zip.stderr || zip.stdout}`)
  }
}

if (!existsSync(join(pkg, 'dist/index.js'))) {
  run('npm', ['run', 'build'], pkg)
}

mkdirSync(outDir, { recursive: true })

for (const target of targets) {
  const stage = join(outDir, `stage-${target.id}`)
  rmSync(stage, { recursive: true, force: true })
  mkdirSync(join(stage, 'server'), { recursive: true })

  copyFileSync(join(pkg, target.manifest), join(stage, 'manifest.json'))
  copyFileSync(join(pkg, 'dist/index.js'), join(stage, 'server/index.js'))
  if (existsSync(join(pkg, 'dist/index.js.map'))) {
    copyFileSync(join(pkg, 'dist/index.js.map'), join(stage, 'server/index.js.map'))
  }
  copyFileSync(join(pkg, 'LICENSE'), join(stage, 'LICENSE'))
  await writeIcon(join(stage, 'icon.png'))

  writeFileSync(
    join(stage, 'package.json'),
    JSON.stringify(
      {
        name: 'lightframes-mcp-bundle',
        private: true,
        type: 'module',
        dependencies: {
          '@napi-rs/canvas': '^1.2.1',
          sharp: '^0.35.6',
        },
      },
      null,
      2,
    ),
  )

  run(
    'npm',
    ['install', '--omit=dev', '--no-fund', '--no-audit', `--os=${target.os}`, `--cpu=${target.cpu}`],
    stage,
  )

  for (const native of target.natives) {
    const nativePath = join(stage, 'node_modules', native)
    if (!existsSync(nativePath)) {
      throw new Error(`Missing native package ${native} for ${target.id}`)
    }
  }

  const outfile = join(outDir, `lightframes-mcp-${target.id}.mcpb`)
  zipBundle(stage, outfile)
  console.error(`wrote ${outfile}`)
}

