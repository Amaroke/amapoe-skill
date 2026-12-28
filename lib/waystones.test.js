const test = require('node:test')
const assert = require('node:assert')
const { chooseTrash, bigBonus, labelOf, pieceFor } = require('./waystones.js')
const { waystones } = require('./mods.json')
const { waystones: settings } = require('../settings.json')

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
  assert.strictEqual(bigBonus(settings.juicy), 'rarity: \\+([5-9].|1..)%|k size: \\+([3-9].|1..)%|iveness: \\+([4-9].|1..)%|p chance: \\+1[1-9].%')
  assert.strictEqual(bigBonus({ itemRarity: 50, monsterRarity: 60 }), 'm rarity: \\+([5-9].|1..)%|r rarity: \\+([6-9].|1..)%')
  assert.throws(() => bigBonus({ packSize: 35 }), /packSize/)
  assert.throws(() => bigBonus({ typo: 30 }), /typo/)
})
