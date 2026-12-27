const test = require('node:test')
const assert = require('node:assert')
const { chooseTablets } = require('./tablets.js')
const { tablets: settings } = require('../settings.json')
const { tablets: MODS } = require('./mods.json')

const price = (name, divine, listings) => ({ name, chaos: divine * 25, listings })
const lists = {
  types: [
    price('Abyss Tablet', 0.4, 1776),
    price('Abyss Tablet', 0.2, 9000),
    price('Overseer Tablet', 0.3, 2),
    price('Overseer Tablet', 0.08, 10000),
    price('Breach Tablet', 0.08, 10000)
  ],
  uniques: [
    price('The Grand Project', 6, 1791),
    price('Cruel Hegemony', 0.005, 4302)
  ]
}

test('keeps the types and uniques above the minimum, on enough listings', () => {
  const { pieces, lines } = chooseTablets(lists, { minimumChaos: 5, mods: { Any: { rarity: 's found in map' }, Abyss: { pits: 'twice as l' }, Breach: { hiveblood: 'hiveb' } } })
  assert.deepStrictEqual(pieces, ['abyss t', 'the gran', 's found in map', 'hiveb'])
  assert.deepStrictEqual(lines, [
    'The Grand Project: 150 chaos, good',
    'Abyss Tablet: 10 chaos, good',
    'Breach Tablet: 2 chaos, good with hiveblood',
    'Overseer Tablet: 2 chaos',
    'Cruel Hegemony: 0.1 chaos'
  ])
})

test('rejects an empty price list', () => {
  assert.throws(() => chooseTablets({ ...lists, types: [] }, settings), /poe\.ninja/)
})

test('each mod piece of the settings matches a tablet mod', () => {
  for (const pieces of Object.values(settings.mods)) for (const [name, piece] of Object.entries(pieces)) assert.ok(MODS.some(mod => mod.toLowerCase().includes(piece)), name)
})
