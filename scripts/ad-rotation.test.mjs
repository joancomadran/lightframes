import test from 'node:test'
import assert from 'node:assert/strict'
import { AMAZON_TAG, SLOT_ADS, adIndex, amazonUrl, isHouseAd } from '../src/lib/affiliate.ts'
import { editorCopy } from '../src/lib/editorCopy.ts'

test('every slot rotates several affiliate picks and exactly one house ad', () => {
  for (const [id, slot] of Object.entries(SLOT_ADS)) {
    const house = slot.entries.filter(isHouseAd)
    const picks = slot.entries.filter((entry) => !isHouseAd(entry))
    assert.equal(house.length, 1, `${id} has one house ad`)
    assert.ok(picks.length >= 5, `${id} has several picks`)
    for (const pick of picks) {
      assert.equal(new URL(amazonUrl(pick)).searchParams.get('tag'), AMAZON_TAG)
      assert.equal(new URL(amazonUrl(pick)).hostname, 'www.amazon.es')
    }
  }
})

test('rotation visits every entry in turn and wraps', () => {
  const count = SLOT_ADS.sidebar.entries.length
  const seen = new Set()
  for (let step = 0; step < count; step++) seen.add(adIndex(7, 0, step, count))
  assert.equal(seen.size, count)
  assert.equal(adIndex(7, 0, count, count), adIndex(7, 0, 0, count))
})

test('sidebar and filmstrip never show the same entry at the same step', () => {
  const { sidebar, filmstrip } = SLOT_ADS
  assert.equal(sidebar.entries.length, filmstrip.entries.length)
  const count = sidebar.entries.length
  for (let step = 0; step < count * 2; step++) {
    assert.notEqual(adIndex(3, sidebar.offset, step, count), adIndex(3, filmstrip.offset, step, count))
  }
})

test('house ad copy exists in both languages', () => {
  assert.equal(editorCopy('es').houseAd.title, 'Tu anuncio podría aparecer aquí')
  assert.equal(editorCopy('en').houseAd.title, 'Your ad could appear here')
})
