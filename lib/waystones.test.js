const test = require('node:test')
const assert = require('node:assert')
const { bigBonus, juicyPieces } = require('./waystones.js')
const { waystones: defaults } = require('../settings.json')

test('writes the big bonus from the minimum of each bonus', () => {
  assert.strictEqual(bigBonus({ itemRarity: 50, monsterRarity: 50, packSize: 30 }), 'rarity: \\+([5-9].|1..)%|k size: \\+([3-9].|1..)%')
  assert.strictEqual(bigBonus({ itemRarity: 50, monsterRarity: 60 }), 'm rarity: \\+([5-9].|1..)%|r rarity: \\+([6-9].|1..)%')
  assert.throws(() => bigBonus({ packSize: 35 }), /packSize/)
  assert.throws(() => bigBonus({ typo: 30 }), /typo/)
  assert.throws(() => bigBonus({ waystoneDropChance: 110 }), /waystoneDropChance/)
})

test('Juicy asks for one big bonus, or a good rarity with a good number of monsters', () => {
  const alone = { itemRarity: 50, monsterRarity: 50, packSize: 30, monsterEffectiveness: 40 }
  const together = { itemRarity: 40, monsterRarity: 40, packSize: 20, monsterEffectiveness: 30 }
  assert.deepStrictEqual(juicyPieces({ alone, together }), {
    juicyRarity: bigBonus({ ...together, packSize: 30, monsterEffectiveness: 40 }),
    juicyMonsters: bigBonus({ ...together, itemRarity: 50, monsterRarity: 50 })
  })
})

test('rejects the old format of the Juicy minimums', () => {
  assert.throws(() => juicyPieces({ ...defaults.juicy, itemRarity: 70 }), /waystones\.juicy\.itemRarity/)
})
