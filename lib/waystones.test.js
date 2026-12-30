const test = require('node:test')
const assert = require('node:assert')
const { chooseTrash, bigBonus, juicyPieces, labelOf, pairClauses, pieceFor } = require('./waystones.js')
const { waystones } = require('./mods.json')
const { waystones: defaults } = require('../settings.json')

const settings = { ...defaults, discardFrom: 4 }

const stats = (physical, elemental, regeneration) => ({ PhysicalMaximumHitTaken: physical, FireMaximumHitTaken: elemental, ColdMaximumHitTaken: elemental, LightningMaximumHitTaken: elemental, ChaosMaximumHitTaken: elemental, LifeRegenRecovery: regeneration })
const DAMAGE = '#% increased Monster Damage'
const SPEED = 'Monsters have #% increased Attack, Cast and Movement Speed'
const CRIT = 'Monsters have #% increased Critical Hit Chance'
const RECOVERY = 'Players have #% less Recovery Rate of Life and Energy Shield'
const names = list => list.map(({ mod }) => mod)

test('rates every waystone mod of poe2db, and no other', () => {
  assert.deepStrictEqual(Object.keys(settings.ratings).sort(), waystones.map(labelOf).sort())
  for (const { danger, against } of Object.values(settings.ratings)) {
    assert.ok(Number.isInteger(danger) && danger >= 0 && danger <= 5)
    assert.ok([undefined, 'elemental', 'chaos', 'physical', 'recovery'].includes(against))
  }
})

const PENETRATION = 'Monster Damage Penetrates #% Elemental Resistances'
const CHAOS = 'Monsters deal #% of Damage as Extra Chaos'
const MAXIMUM = '#% maximum Player Resistances'

test('gives the same weight to physical and elemental when elemental hits are three times higher', () => {
  for (const elemental of [8000, 9000, 11000]) {
    const { trash, kept } = chooseTrash(stats(3000, elemental, 50), settings)
    assert.deepStrictEqual(names(trash).sort(), [DAMAGE, SPEED, CRIT, PENETRATION, MAXIMUM].sort())
    assert.deepStrictEqual(kept, [])
  }
})

test('accepts the elemental mods when physical defence is clearly the weakest', () => {
  const { trash, kept } = chooseTrash(stats(3000, 20000, 50), settings)
  assert.deepStrictEqual(names(trash).sort(), [DAMAGE, SPEED, CRIT].sort())
  assert.deepStrictEqual(names(kept).sort(), [PENETRATION, MAXIMUM].sort())
  assert.ok(kept.every(({ reason }) => /physical/.test(reason)))
})

test('discards every elemental and chaos mod when both defences are clearly the weakest', () => {
  assert.strictEqual(chooseTrash(stats(3000, 4000, 50), settings).trash.length, 10)
})

test('a weak chaos defence only raises the chaos mod', () => {
  const weakChaos = { ...stats(3000, 9000, 50), ChaosMaximumHitTaken: 4000 }
  assert.deepStrictEqual(names(chooseTrash(weakChaos, settings).trash).sort(), [DAMAGE, SPEED, CRIT, PENETRATION, MAXIMUM, CHAOS].sort())
  assert.deepStrictEqual(names(chooseTrash(weakChaos, { ...settings, discardFrom: 5 }).trash), [PENETRATION])
})

test('a weak elemental defence leaves the chaos mod alone', () => {
  const { trash } = chooseTrash({ ...stats(3000, 4000, 50), ChaosMaximumHitTaken: 9000 }, settings)
  assert.strictEqual(trash.length, 9)
  assert.ok(!names(trash).includes(CHAOS))
})

test('discards reduced life recovery only without life regeneration', () => {
  assert.ok(names(chooseTrash(stats(3000, 9000, -54), settings).trash).includes(RECOVERY))
  assert.ok(!names(chooseTrash(stats(3000, 9000, 14), settings).trash).includes(RECOVERY))
  assert.ok(!names(chooseTrash(stats(3000, 2500, -54), settings).trash).some(mod => /Cooldown/.test(mod)))
})

test('raises the mods against physical defence when it is clearly the weakest', () => {
  const armour = 'Monsters Break Armour equal to #% of Physical Damage dealt'
  const ratings = { ...settings.ratings, [armour]: { danger: 3, against: 'physical' } }
  assert.ok(names(chooseTrash(stats(3000, 20000, 50), { ...settings, ratings }).trash).includes(armour))
  assert.ok(!names(chooseTrash(stats(3000, 9000, 50), { ...settings, ratings }).trash).includes(armour))
})

test('follows the mods the player adds or keeps, and the discard level', () => {
  const life = '#% more Monster Life'
  const { trash, kept } = chooseTrash(stats(3000, 9000, 50), { ...settings, add: [life], keep: [CRIT] })
  assert.ok(names(trash).includes(life) && !names(trash).includes(CRIT))
  assert.ok(names(kept).includes(CRIT))
  assert.deepStrictEqual(chooseTrash(stats(3000, 9000, 50), { ...settings, discardFrom: 6 }).trash, [])
  assert.throws(() => chooseTrash(stats(3000, 9000, 50), { ...settings, add: ['typo'] }), /Unknown waystone mod: typo/)
})

test('rejects unusable data', () => {
  assert.throws(() => chooseTrash(stats(1, 1, 1), { ...settings, ratings: {} }), /No danger rating/)
  assert.throws(() => chooseTrash(stats(1, 1, 1), { ...settings, ratings: { ...settings.ratings, typo: { danger: 1 } } }), /Unknown waystone mod: typo/)
  assert.throws(() => chooseTrash({ PhysicalMaximumHitTaken: 3000 }, settings), /maximum hit/)
})

test('gives each mod whole words that no other mod contains', () => {
  for (const text of waystones) {
    const piece = pieceFor(text)
    assert.ok(piece.length >= 6 && piece.length <= 20, `${piece} for ${text}`)
    assert.match(text.toLowerCase(), new RegExp(`\\b${piece}\\b`))
    assert.deepStrictEqual(waystones.filter(other => other.toLowerCase().includes(piece)), [text], piece)
  }
})

test('writes the big bonus from the minimum of each bonus', () => {
  assert.strictEqual(bigBonus({ itemRarity: 50, monsterRarity: 50, packSize: 30 }), 'rarity: \\+([5-9].|1..)%|k size: \\+([3-9].|1..)%')
  assert.strictEqual(bigBonus({ itemRarity: 50, monsterRarity: 60 }), 'm rarity: \\+([5-9].|1..)%|r rarity: \\+([6-9].|1..)%')
  assert.throws(() => bigBonus({ packSize: 35 }), /packSize/)
  assert.throws(() => bigBonus({ typo: 30 }), /typo/)
  assert.throws(() => bigBonus({ waystoneDropChance: 110 }), /waystoneDropChance/)
})

test('a dangerous mod alone is accepted, and counted for the pairs', () => {
  const { trash, risky } = chooseTrash(stats(4000, 12600, -89), defaults)
  assert.deepStrictEqual(names(trash), [PENETRATION])
  assert.deepStrictEqual(names(risky).sort(), [DAMAGE, SPEED, CRIT, MAXIMUM, RECOVERY].sort())
})

test('a mod that the player always accepts never counts in a pair', () => {
  assert.ok(!names(chooseTrash(stats(4000, 12600, 50), { ...defaults, keep: [CRIT] }).risky).includes(CRIT))
})

test('gives the score of every mod for the character', () => {
  const { scores } = chooseTrash(stats(4000, 12600, -89), defaults)
  assert.strictEqual(scores.length, waystones.length)
  assert.deepStrictEqual(scores[0], { mod: PENETRATION, danger: 5, change: undefined })
  assert.deepStrictEqual(scores.find(({ mod }) => mod === RECOVERY), { mod: RECOVERY, danger: 4, change: 'no life regeneration' })
})

const found = (clauses, mods) => clauses.every(clause => mods.some(mod => clause.split('|').includes(mod)))

test('writes the pairs of risky mods, from the most complete search to the shortest', () => {
  const risky = ['a', 'b', 'c', 'd', 'e'].map(piece => ({ mod: piece, piece }))
  const candidates = pairClauses(risky)
  assert.deepStrictEqual(candidates.map(({ missed }) => missed.length), [0, 1, 2, 4, 10])
  for (const { clauses, missed } of candidates.slice(0, -1)) {
    for (const { mod } of risky) assert.ok(!found(clauses, [mod]), mod)
    for (const [i, { mod }] of risky.entries()) for (const { mod: other } of risky.slice(i + 1)) assert.strictEqual(found(clauses, [mod, other]), !missed.some(([a, b]) => a === mod && b === other), mod + other)
  }
  assert.deepStrictEqual(pairClauses(risky.slice(0, 1)), [{ clauses: [''], missed: [] }])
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
