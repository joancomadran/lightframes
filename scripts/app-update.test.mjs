import test from 'node:test'
import assert from 'node:assert/strict'
import { readVersionId, remoteBuildIsNewer, versionUrlForPage } from '../src/lib/appUpdate.ts'

test('the version file is read from the page origin only', () => {
  assert.equal(versionUrlForPage('https://www.lightframes.si/editor'), 'https://www.lightframes.si/version.json')
  assert.equal(versionUrlForPage('https://www.lightframes.si/es/editor?look=film'), 'https://www.lightframes.si/version.json')
  assert.equal(versionUrlForPage('http://127.0.0.1:4321/editor'), 'http://127.0.0.1:4321/version.json')
  assert.equal(versionUrlForPage('not a url'), null)
})

test('a different build id is a newer deploy, and empty ids are ignored', () => {
  assert.equal(remoteBuildIsNewer('abc', 'def'), true)
  assert.equal(remoteBuildIsNewer('abc', 'abc'), false)
  assert.equal(remoteBuildIsNewer('abc', ''), false)
  assert.equal(remoteBuildIsNewer('abc', 12), false)
  assert.equal(remoteBuildIsNewer('', 'def'), false)
  assert.equal(readVersionId({ id: 'def' }), 'def')
  assert.equal(readVersionId({ id: '' }), null)
  assert.equal(readVersionId(null), null)
  assert.equal(readVersionId({ name: 'def' }), null)
})
