const test = require('node:test')
const assert = require('node:assert')
const { tabletPieces } = require('./tablets.js')
const { tablets: settings } = require('../settings.json')
const { tablets: MODS } = require('./mods.json')

test('joins the mods to search', () => {
  assert.deepStrictEqual(tabletPieces({ rarity: 'rar', pits: 'pit' }), { juicyTablet: 'rar|pit' })
})

test('each mod piece of the settings matches a tablet mod', () => {
  for (const [name, piece] of Object.entries(settings)) assert.ok(MODS.some(mod => new RegExp(piece, 'i').test(mod)), name)
})

test('leaves out a stat that the player turned off, and rejects the old format', () => {
  assert.deepStrictEqual(tabletPieces({ rarity: 'rar', pits: null, size: '' }), { juicyTablet: 'rar' })
  assert.throws(() => tabletPieces({ rarity: 'rar', best: { omens: 'omens' } }), /tablets\.best/)
})
