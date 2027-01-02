import test from 'node:test'
import assert from 'node:assert/strict'
import {
  COFFEE_TIP_COOLDOWN_MS,
  COFFEE_TIP_MIN_EXPORTS,
  COFFEE_TIP_STORAGE_KEY,
  coffeeTipDecision,
  coffeeTipPending,
  markCoffeeTipOutcome,
  noteCoffeeTipExport,
  readCoffeeTip,
  resetCoffeeTipForTests,
} from '../src/lib/coffeeTip.ts'
import { donateHref } from '../src/lib/starNudge.ts'

function memory(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key, value) {
      data[key] = value
    },
  }
}

const quiet = { surveyShown: false, starShown: false, installShown: false, creator: false }

test('the coffee link stays a plain Buy Me a Coffee URL', () => {
  assert.equal(donateHref(), 'https://buymeacoffee.com/devcoma')
})

test('the tip waits until the third export and never stacks with other prompts', () => {
  assert.equal(COFFEE_TIP_MIN_EXPORTS, 3)
  assert.deepEqual(
    coffeeTipDecision({ creator: false, exports: 2, now: 1, surveyShown: false, starShown: false, installShown: false }),
    { show: false, reason: 'too-soon' },
  )
  assert.deepEqual(
    coffeeTipDecision({ creator: false, exports: 3, now: 1, surveyShown: true, starShown: false, installShown: false }),
    { show: false, reason: 'survey' },
  )
  assert.deepEqual(
    coffeeTipDecision({ creator: false, exports: 3, now: 1, surveyShown: false, starShown: true, installShown: false }),
    { show: false, reason: 'star' },
  )
  assert.deepEqual(
    coffeeTipDecision({ creator: false, exports: 3, now: 1, surveyShown: false, starShown: false, installShown: true }),
    { show: false, reason: 'install' },
  )
  assert.deepEqual(
    coffeeTipDecision({ creator: true, exports: 8, now: 1, surveyShown: false, starShown: false, installShown: false }),
    { show: false, reason: 'creator' },
  )
  assert.deepEqual(
    coffeeTipDecision({ creator: false, exports: 3, now: 1, surveyShown: false, starShown: false, installShown: false }),
    { show: true, reason: 'show' },
  )
})

test('dismiss or a coffee click hides the tip for a long cooldown', () => {
  resetCoffeeTipForTests()
  const store = memory()
  const start = 1_700_000_000_000
  assert.equal(noteCoffeeTipExport(quiet, store, start), false)
  assert.equal(noteCoffeeTipExport(quiet, store, start), false)
  assert.equal(noteCoffeeTipExport(quiet, store, start), true)
  assert.equal(coffeeTipPending(), true)
  markCoffeeTipOutcome('dismissed', store, start)
  assert.equal(coffeeTipPending(), false)
  const stored = readCoffeeTip(store)
  assert.equal(stored.exports, 3)
  assert.equal(stored.outcome, 'dismissed')
  assert.equal(stored.hiddenUntil, start + COFFEE_TIP_COOLDOWN_MS)
  assert.equal(noteCoffeeTipExport(quiet, store, start + 1000), false)
  assert.equal(
    coffeeTipDecision({
      creator: false,
      exports: 4,
      hiddenUntil: stored.hiddenUntil,
      now: start + 1000,
      surveyShown: false,
      starShown: false,
      installShown: false,
    }).reason,
    'cooldown',
  )
  assert.equal(noteCoffeeTipExport(quiet, store, start + COFFEE_TIP_COOLDOWN_MS), true)
  markCoffeeTipOutcome('clicked', store, start + COFFEE_TIP_COOLDOWN_MS)
  assert.equal(JSON.parse(store.data[COFFEE_TIP_STORAGE_KEY]).outcome, 'clicked')
})

test('a stacked export still counts, and a broken store cannot throw', () => {
  resetCoffeeTipForTests()
  const store = memory()
  assert.equal(noteCoffeeTipExport({ ...quiet, surveyShown: true }, store, 10), false)
  assert.equal(noteCoffeeTipExport({ ...quiet, starShown: true }, store, 10), false)
  assert.equal(readCoffeeTip(store).exports, 2)
  const broken = {
    getItem() {
      return '{'
    },
    setItem() {
      throw new Error('quota')
    },
  }
  assert.doesNotThrow(() => noteCoffeeTipExport(quiet, broken, 10))
  assert.doesNotThrow(() => markCoffeeTipOutcome('dismissed', broken, 10))
})
