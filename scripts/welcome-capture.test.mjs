import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WELCOME_CAPTURE_COOLDOWN_MS,
  welcomeCaptureDecision,
} from '../src/lib/welcomeCapture.ts'
import { WELCOME_PACK_LOOKS } from '../src/lib/welcomePackPresets.ts'
import { FILM_PACK_LOOKS } from '../src/lib/filmPackPresets.ts'
import pack from '../src/data/free-pack-looks.json' with { type: 'json' }

test('the welcome capture card stays hidden for Creator, subscribers, and stacked prompts', () => {
  const base = {
    creator: false,
    subscribed: false,
    now: 1_000,
    surveyShown: false,
    starShown: false,
    installShown: false,
    coffeeShown: false,
    requested: true,
  }
  assert.equal(welcomeCaptureDecision(base).show, true)
  assert.equal(welcomeCaptureDecision({ ...base, creator: true }).reason, 'creator')
  assert.equal(welcomeCaptureDecision({ ...base, subscribed: true }).reason, 'subscribed')
  assert.equal(welcomeCaptureDecision({ ...base, surveyShown: true }).reason, 'survey')
  assert.equal(welcomeCaptureDecision({ ...base, starShown: true }).reason, 'star')
  assert.equal(welcomeCaptureDecision({ ...base, installShown: true }).reason, 'install')
  assert.equal(welcomeCaptureDecision({ ...base, coffeeShown: true }).reason, 'coffee')
  assert.equal(
    welcomeCaptureDecision({ ...base, hiddenUntil: 1_000 + WELCOME_CAPTURE_COOLDOWN_MS, now: 2_000 }).reason,
    'cooldown',
  )
})

test('welcome looks are four original everyday names, distinct from the free and film packs', () => {
  assert.equal(WELCOME_PACK_LOOKS.length, 4)
  const names = new Set([
    ...pack.looks.map((look) => look.name),
    ...FILM_PACK_LOOKS.map((look) => look.name),
  ])
  for (const look of WELCOME_PACK_LOOKS) {
    assert.equal(names.has(look.name), false)
  }
})
