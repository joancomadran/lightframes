#!/usr/bin/env node
/*
 * Lightframes Creator keys (see src/lib/pro.ts; the code still calls it Pro).
 *
 *   node scripts/pro-key.mjs keygen <private.pem>   new key pair: writes the private key, prints the public one
 *   node scripts/pro-key.mjs issue <private.pem>    prints one new Creator key
 *
 * The private key never goes in the repository. Keep it in a password manager;
 * the shop's webhook will read it from an environment variable.
 */
import { createPrivateKey, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export const PREFIX = 'LF-CREATOR-'

const base64url = (bytes) => Buffer.from(bytes).toString('base64url')

/** A signed key for `privateKeyPem`. No personal data: a random id and the issue day. */
export function issueProKey(privateKeyPem, now = Date.now()) {
  const payload = { v: 1, p: 'pro', i: base64url(randomBytes(9)), t: Math.floor(now / 86_400_000) }
  const body = Buffer.from(JSON.stringify(payload))
  const signature = sign(null, body, createPrivateKey(privateKeyPem))
  return `${PREFIX}${base64url(body)}.${base64url(signature)}`
}

function main([command, path]) {
  if (command === 'keygen' && path) {
    if (existsSync(path)) throw new Error(`${path} already exists`)
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    writeFileSync(path, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 })
    console.log(`Private key written to ${path}`)
    console.log(`PRO_PUBLIC_KEY = '${publicKey.export({ format: 'jwk' }).x}'`)
    return
  }
  if (command === 'issue' && path) {
    console.log(issueProKey(readFileSync(path, 'utf8')))
    return
  }
  console.error('Usage: node scripts/pro-key.mjs keygen|issue <private.pem>')
  process.exitCode = 1
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2))
