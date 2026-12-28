const test = require('node:test')
const assert = require('node:assert')
const { tabletPieces } = require('./tablets.js')
const { tablets: settings } = require('../settings.json')
const { tablets: MODS } = require('./mods.json')

test('joins the mods of each level', () => {
  assert.deepStrictEqual(tabletPieces({ best: { omens: 'omens' }, good: { rarity: 'rar', pits: 'pit' } }), { bestTablet: 'omens', goodTablet: 'rar|pit' })
})

test('each mod piece of the settings matches a tablet mod', () => {
  for (const pieces of Object.values(settings)) for (const [name, piece] of Object.entries(pieces)) assert.ok(MODS.some(mod => new RegExp(piece, 'i').test(mod)), name)
})
