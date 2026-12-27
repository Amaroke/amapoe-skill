const test = require('node:test')
const assert = require('node:assert')
const { chooseTrash, bigBonus, pieceFor } = require('./waystones.js')
const { waystones } = require('./mods.json')

const gameData = {
  scoring: { statReferences: { itemRarity: 100, monsterRarity: 105, packSize: 65, monsterEffectiveness: 70, waystoneDropChance: 155 }, dominantLegendaryOverride: { waystoneDropChance: 70 } },
  dangerPatterns: [
    { id: 'reduced-recovery', label: 'Reduced Recovery', severity: 'moderate', pattern: '(?:reduced|less)\\s+[^\\n]{0,30}?recovery' },
    { id: 'high-crit-monsters', label: 'High Crit Monsters', severity: 'strong', pattern: 'monsters?\\s+(?:have|gain|deal)[^\\n]{0,40}critical' },
    { id: 'elemental-penetration', label: 'Elemental Penetration', severity: 'strong', pattern: 'monsters?[^\\n]{0,40}penetrat(?:e|es|ion)' },
    { id: 'extra-elemental-damage', label: 'Extra Elemental Damage', severity: 'strong', pattern: '(?:deals?|gains?)[^\\n]{0,30}?damage\\s+as\\s+extra' },
    { id: 'lowered-max-resistances', label: 'Lowered Max Resistances', severity: 'strong', pattern: 'maximum\\s+player\\s+resistances' },
    { id: 'additional-projectiles', label: 'Extra Projectiles', severity: 'moderate', pattern: 'fires?\\s+\\d+\\s+additional\\s+projectiles?' }
  ]
}
const stats = (physical, elemental, regeneration) => ({ PhysicalMaximumHitTaken: physical, FireMaximumHitTaken: elemental, ColdMaximumHitTaken: elemental, LightningMaximumHitTaken: elemental, ChaosMaximumHitTaken: elemental, LifeRegenRecovery: regeneration })
const CRIT = 'Monsters have #% increased Critical Hit Chance'
const RECOVERY = 'Players have #% less Recovery Rate of Life and Energy Shield'
const names = list => list.map(({ mod }) => mod)

test('discards severe mods, except the elemental ones when physical hits kill first', () => {
  const { trash, kept } = chooseTrash(gameData, stats(3000, 9000, 50))
  assert.deepStrictEqual(names(trash), [CRIT])
  assert.strictEqual(kept.length, 6)
  assert.ok(kept.every(({ reason }) => /physical/.test(reason)))
})

test('discards the elemental mods when an elemental or chaos hit kills first', () => {
  const { trash, kept } = chooseTrash(gameData, stats(3000, 2500, 50))
  assert.strictEqual(trash.length, 7)
  assert.deepStrictEqual(kept, [])
})

test('discards reduced life recovery only without life regeneration', () => {
  assert.ok(names(chooseTrash(gameData, stats(3000, 9000, -54)).trash).includes(RECOVERY))
  assert.ok(!names(chooseTrash(gameData, stats(3000, 9000, 14)).trash).includes(RECOVERY))
  assert.ok(!names(chooseTrash(gameData, stats(3000, 2500, -54)).trash).some(mod => /Cooldown/.test(mod)))
})

test('follows the mods the player adds or keeps', () => {
  const choice = { add: ['#% increased Monster Damage'], keep: [CRIT] }
  assert.deepStrictEqual(names(chooseTrash(gameData, stats(3000, 9000, 50), choice).trash), ['#% increased Monster Damage'])
  assert.throws(() => chooseTrash(gameData, stats(3000, 9000, 50), { add: ['typo'] }), /Unknown waystone mod: typo/)
})

test('rejects unusable data', () => {
  assert.throws(() => chooseTrash({ dangerPatterns: [] }, stats(1, 1, 1)), /Waystone Analyzer/)
  assert.throws(() => chooseTrash(gameData, { PhysicalMaximumHitTaken: 3000 }), /maximum hit/)
})

test('gives each mod whole words that no other mod contains', () => {
  for (const text of waystones) {
    const piece = pieceFor(text)
    assert.ok(piece.length >= 6 && piece.length <= 20, `${piece} for ${text}`)
    assert.match(text.toLowerCase(), new RegExp(`\\b${piece}\\b`))
    assert.deepStrictEqual(waystones.filter(other => other.toLowerCase().includes(piece)), [text], piece)
  }
})

test('writes the big bonus from half of each published ceiling', () => {
  assert.strictEqual(bigBonus(gameData), 'm rarity: \\+([5-9].|1..)%|r rarity: \\+([5-9].|1..)%|k size: \\+([3-9].|1..)%|iveness: \\+([4-9].|1..)%|p chance: \\+([7-9].|1..)%')
})
