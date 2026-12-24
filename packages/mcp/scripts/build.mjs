import { chmod } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const root = dirname(fileURLToPath(import.meta.url))
const pkg = join(root, '..')

await esbuild.build({
  absWorkingDir: pkg,
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: true,
  external: ['sharp', '@napi-rs/canvas', '@napi-rs/canvas-*'],
  logLevel: 'info',
})

await chmod(join(pkg, 'dist/index.js'), 0o755)
