const test = require('node:test')
const assert = require('node:assert')
const { sellSearches } = require('./sell.js')

const LIMIT = 250
const row = (name, chaos) => ({ name, chaos })
const matches = (text, name) => new RegExp(text.slice(1, -1), 'i').test(name)
const found = (searches, name) => searches.filter(({ text }) => matches(text, name)).map(search => search.name)

const ROWS = [
  row('Mirror of Kalandra', 5000), row('Omen of Light', 400), row('Uncut Skill Gem (Level 20)', 70), row('Uncut Skill Gem (Level 19)', 2),
  row('Orb of Chance', 5), row('Orb of Alchemy', 0.1), row('Simulacrum', 198), row('Simulacrum Splinter', 1), row('Divine Orb', 20)
]

test('matches what is worth the minimum and nothing cheaper', () => {
  const { searches, sold } = sellSearches(ROWS, { minimum: 5, keep: ['Divine Orb'] })
  for (const name of ['Mirror of Kalandra', 'Omen of Light', 'Uncut Skill Gem (Level 20)', 'Orb of Chance']) assert.deepStrictEqual(found(searches, name), ['Sell 1'], name)
  for (const name of ['Uncut Skill Gem (Level 19)', 'Orb of Alchemy', 'Simulacrum Splinter', 'Divine Orb']) assert.deepStrictEqual(found(searches, name), [], name)
  assert.strictEqual(sold, 5)
})

test('names the items hidden inside a cheaper name, and the unknown items to keep', () => {
  const { missed, unknown } = sellSearches(ROWS, { minimum: 5, keep: ['divine orb', 'Typo'] })
  assert.deepStrictEqual(missed, ['Simulacrum'])
  assert.deepStrictEqual(unknown, ['Typo'])
})

test('uses as many searches as needed, the most expensive items first', () => {
  let seed = 1
  const letter = () => String.fromCharCode(97 + (seed = seed * 48271 % 2147483647) % 26)
  const rows = Array.from({ length: 200 }, (_, i) => row(Array.from({ length: 9 }, letter).join(''), 1000 - i))
  const { searches } = sellSearches(rows, { minimum: 5, keep: [] })
  assert.ok(searches.length > 2)
  assert.deepStrictEqual(searches.map(({ name }) => name), searches.map((_, i) => `Sell ${i + 1}`))
  for (const { text } of searches) assert.ok(text.length <= LIMIT)
  for (const { name } of rows) assert.ok(found(searches, name).length, name)
  assert.ok(found(searches, rows[0].name).includes('Sell 1'))
  assert.ok(found(searches, rows[199].name).includes(searches.at(-1).name))
})

test('avoids the fragments found in the text of other items', () => {
  const { searches } = sellSearches([row('Orb of Light', 50)], { minimum: 5, keep: [] }, [{ text: '20% increased Light Radius' }, { name: 'Orb of storms', text: 'Orb of storms' }])
  assert.deepStrictEqual(found(searches, 'Orb of Light'), ['Sell 1'])
  for (const text of ['20% increased Light Radius', 'Orb of storms']) assert.deepStrictEqual(found(searches, text), [])
})

test('takes the full name when the text of another item mentions it, and says so', () => {
  const rows = [row('Orb of Annulment', 50), row('Omen of Greed', 1)]
  const own = { name: 'Orb of Annulment', text: 'Removes a modifier, like every Annulment' }
  const alone = sellSearches(rows, { minimum: 5, keep: [] }, [own])
  assert.deepStrictEqual([alone.missed, alone.mentioned], [[], []])
  const both = sellSearches(rows, { minimum: 5, keep: [] }, [own, { name: 'Omen of Greed', text: 'Your next Orb of Annulment removes two modifiers' }])
  assert.deepStrictEqual([both.missed, both.mentioned], [[], ['Orb of Annulment']])
  assert.deepStrictEqual(both.searches, [{ name: 'Sell 1', text: '"orb of annulment"' }])
})

test('starts every fragment at the start of a word', () => {
  const { searches } = sellSearches(ROWS, { minimum: 5, keep: [] })
  const names = ROWS.map(({ name }) => name.toLowerCase())
  for (const piece of searches.flatMap(({ text }) => text.slice(1, -1).replace(/\\/g, '').split('|'))) {
    assert.ok(piece.length >= 5, piece)
    assert.ok(names.some(name => ` ${name}`.includes(` ${piece}`)), piece)
  }
})

test('sells only the chosen categories, without matching the others', () => {
  const rows = [{ ...row('Omen of Light', 50), type: 'Ritual' }, { ...row('Lightless Key', 90), type: 'Fragments' }]
  const { searches, sold } = sellSearches(rows, { minimum: 20, keep: [], lists: ['Ritual'] })
  assert.strictEqual(sold, 1)
  assert.deepStrictEqual(found(searches, 'Omen of Light'), ['Sell 1'])
  assert.deepStrictEqual(found(searches, 'Lightless Key'), [])
  assert.throws(() => sellSearches(rows, { minimum: 20, keep: [], lists: ['Typo'] }), /Unknown category to sell: Typo/)
})

test('gives no search when nothing is worth the minimum', () => {
  assert.deepStrictEqual(sellSearches([row('Orb of Alchemy', 0.1)], { minimum: 5, keep: [] }).searches, [])
  assert.throws(() => sellSearches([], { minimum: 5, keep: [] }), /No price/)
})
