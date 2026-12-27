const test = require('node:test')
const assert = require('node:assert')
const { tabletPieces } = require('./tablets.js')
const { tablets: settings } = require('../settings.json')
const { tablets: MODS } = require('./mods.json')

test('separates the general mods from the mechanic ones', () => {
  assert.deepStrictEqual(tabletPieces({ Any: { rarity: 'rar', monsters: 'mon' }, Abyss: { pits: 'pit' }, Breach: { hiveblood: 'hiveb' } }), { general: 'rar|mon', mechanic: 'pit|hiveb' })
})

test('each mod piece of the settings matches a tablet mod', () => {
  for (const pieces of Object.values(settings.mods)) for (const [name, piece] of Object.entries(pieces)) assert.ok(MODS.some(mod => new RegExp(piece, 'i').test(mod)), name)
})
