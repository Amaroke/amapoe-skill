const test = require('node:test')
const assert = require('node:assert')
const { parseList, findPrice } = require('./prices.js')

const exchange = { core: { rates: { exalted: 400, chaos: 25 } }, lines: [{ id: 'bat-idol', primaryValue: 6.95 }, { id: 'alch', primaryValue: 0.004 }], items: [{ id: 'bat-idol', name: 'Bat Idol' }, { id: 'alch', name: 'Orb of Alchemy' }] }
const stash = { core: { rates: { exalted: 400, chaos: 25 } }, lines: [{ name: 'Skysliver', baseType: 'Winged Spear', primaryValue: 2, listingCount: 50 }, { name: 'Skysliver', baseType: 'Runeforged Winged Spear', primaryValue: 0.4, listingCount: 3 }] }

test('reads both kinds of poe.ninja lists', () => {
  assert.deepStrictEqual(parseList(exchange).map(({ name, divine }) => [name, divine]), [['Bat Idol', 6.95], ['Orb of Alchemy', 0.004]])
  assert.strictEqual(parseList(stash)[0].chaos, 50)
  assert.deepStrictEqual(parseList({ core: { rates: {} }, lines: [] }), [])
})

test('gives the price in the most readable currency, for each variant', () => {
  const rows = [...parseList(exchange), ...parseList(stash)]
  assert.strictEqual(findPrice(rows, 'bat idol'), 'Bat Idol: 6.95 divine')
  assert.strictEqual(findPrice(rows, 'Orb of Alchemy'), 'Orb of Alchemy: 1.6 exalted')
  assert.strictEqual(findPrice(rows, 'Skysliver'), 'Skysliver, Winged Spear: 2 divine\nSkysliver, Runeforged Winged Spear: 10 chaos, only 3 listings')
  assert.strictEqual(findPrice(rows, 'Bat'), 'Bat: price not found')
})
