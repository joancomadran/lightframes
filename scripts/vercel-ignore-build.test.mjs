import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./vercel-ignore-build.sh', import.meta.url))
const gitIdentity = {
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
}

function git(cwd, args) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...gitIdentity },
  })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return (result.stdout || '').trim()
}

function write(cwd, path, contents) {
  const full = join(cwd, path)
  mkdirSync(join(full, '..'), { recursive: true })
  writeFileSync(full, contents)
}

function commit(cwd, message) {
  git(cwd, ['add', '-A'])
  git(cwd, ['commit', '-m', message])
}

function initRepo() {
  const cwd = mkdtempSync(join(tmpdir(), 'vercel-ignore-'))
  git(cwd, ['init', '-b', 'main'])
  write(cwd, 'src/content/blog/en/post.mdx', 'hello\n')
  write(cwd, 'docs/DEPLOY.md', 'docs\n')
  write(cwd, 'README.md', 'read\n')
  write(cwd, 'public/favicon.svg', '<svg></svg>\n')
  commit(cwd, 'init')
  return cwd
}

function run(cwd, extra = {}) {
  const env = { ...process.env, ...extra }
  if (!Object.hasOwn(extra, 'VERCEL_GIT_PREVIOUS_SHA')) delete env.VERCEL_GIT_PREVIOUS_SHA
  return spawnSync('bash', [script], { cwd, encoding: 'utf8', env })
}

function finish(cwd) {
  rmSync(cwd, { recursive: true, force: true })
}

test('packages/mcp-only change skips', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    write(cwd, 'packages/mcp/src/index.ts', 'export {}\n')
    write(cwd, 'packages/mcp/README.md', 'mcp\n')
    commit(cwd, 'mcp package only')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stderr, /vercel-ignore: skip/)
  } finally {
    finish(cwd)
  }
})

test('docs-only change skips', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    write(cwd, 'docs/DEPLOY.md', 'docs changed\n')
    write(cwd, 'README.md', 'read changed\n')
    write(cwd, '.github/workflows/ci.yml', 'name: CI\n')
    write(cwd, 'LICENSE', 'MIT\n')
    commit(cwd, 'docs only')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stderr, /vercel-ignore: skip/)
  } finally {
    finish(cwd)
  }
})

test('src/content blog post change builds', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    write(cwd, 'src/content/blog/en/post.mdx', 'a new post\n')
    commit(cwd, 'blog post')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /vercel-ignore: build/)
    assert.match(result.stderr, /src\/content\/blog\/en\/post\.mdx/)
  } finally {
    finish(cwd)
  }
})

test('mixed docs and blog change builds', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    write(cwd, 'docs/DEPLOY.md', 'docs changed\n')
    write(cwd, 'src/content/blog/es/nota.mdx', 'nota\n')
    commit(cwd, 'docs and a post')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /src\/content\/blog\/es\/nota\.mdx/)
  } finally {
    finish(cwd)
  }
})

test('unset previous SHA falls back to HEAD^', () => {
  const cwd = initRepo()
  try {
    write(cwd, 'docs/SEO.md', 'seo\n')
    commit(cwd, 'another doc')
    const skipped = run(cwd)
    assert.equal(skipped.status, 0, skipped.stderr)

    write(cwd, 'public/favicon.svg', '<svg>x</svg>\n')
    commit(cwd, 'icon')
    const built = run(cwd)
    assert.equal(built.status, 1, built.stderr)
    assert.match(built.stderr, /public\/favicon\.svg/)
  } finally {
    finish(cwd)
  }
})

test('a set but unreachable previous SHA builds instead of skipping', () => {
  const cwd = initRepo()
  try {
    write(cwd, 'docs/DEPLOY.md', 'only docs\n')
    commit(cwd, 'docs')
    const result = run(cwd, {
      VERCEL_GIT_PREVIOUS_SHA: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /not reachable/)
  } finally {
    finish(cwd)
  }
})

test('a shallow clone that is missing the previous SHA builds', () => {
  const origin = initRepo()
  const shallow = mkdtempSync(join(tmpdir(), 'vercel-ignore-shallow-'))
  try {
    const prev = git(origin, ['rev-parse', 'HEAD'])
    write(origin, 'docs/DEPLOY.md', 'docs on the tip\n')
    commit(origin, 'docs tip')
    git(origin, ['clone', '--no-local', '--depth', '1', origin, shallow])
    const result = run(shallow, { VERCEL_GIT_PREVIOUS_SHA: prev })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /not reachable/)
  } finally {
    finish(origin)
    finish(shallow)
  }
})

test('the first commit has no parent and builds', () => {
  const cwd = initRepo()
  try {
    const result = run(cwd)
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /no previous commit/)
  } finally {
    finish(cwd)
  }
})

test('a rename out of src still builds', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    git(cwd, ['mv', 'src/content/blog/en/post.mdx', 'docs/moved.mdx'])
    commit(cwd, 'move the post out of the site')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /src\/content\/blog\/en\/post\.mdx/)
  } finally {
    finish(cwd)
  }
})

test('package.json and vercel.json build even beside docs', () => {
  const cwd = initRepo()
  try {
    const base = git(cwd, ['rev-parse', 'HEAD'])
    write(cwd, 'docs/DEPLOY.md', 'docs\n')
    write(cwd, 'vercel.json', '{}\n')
    commit(cwd, 'config')
    const result = run(cwd, { VERCEL_GIT_PREVIOUS_SHA: base })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /vercel\.json/)
  } finally {
    finish(cwd)
  }
})

test('running outside a git checkout builds', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'vercel-ignore-nogit-'))
  try {
    const result = run(cwd)
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /not a git checkout/)
  } finally {
    finish(cwd)
  }
})
