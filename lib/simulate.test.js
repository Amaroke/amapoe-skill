const { test, describe } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { simulate, alerts, changed, compareEnemies, report } = require('./simulate.js')

const xml = fs.readFileSync(path.join(__dirname, 'fixtures', 'build.xml'), 'utf8')
const sword = dps => `Rarity: RARE
Test Edge
Holy Longsword
Quality: 20
Sockets: S S
Rune: Perfect Iron Rune
Rune: Perfect Iron Rune
Implicits: 0
${dps}% increased Physical Damage
Adds 51 to 86 Physical Damage
28% increased Attack Speed`
const run = variants => simulate({ xml, variants })
const one = async (...changes) => (await run([{ name: 'test', changes }]))

describe('simulator', { concurrency: Math.max(4, os.availableParallelism() / 2) }, () => {
  test('matches the stats stored in the build', async () => {
    const { before } = await run([])
    for (const stat of ['TotalDPS', 'TotalEHP', 'Life', 'Armour', 'Str', 'Dex']) {
      const expected = +xml.match(new RegExp(`<PlayerStat[^>]*stat="${stat}"[^>]*>`))[0].match(/value="([^"]*)"/)[1]
      assert.ok(Math.abs(before[stat] / expected - 1) < 0.02, `${stat} ${before[stat]} instead of ${expected}`)
    }
  })

  test('compares items, each variant starting from the original build', async () => {
    const { before, variants: [weak, strong, none] } = await run([
      { name: 'weak', changes: [{ slot: 'Weapon 1', item: sword(50) }] },
      { name: 'strong', changes: [{ slot: 'Weapon 1', item: sword(179) }] },
      { name: 'nothing', changes: [] }
    ])
    assert.ok(strong.after.TotalDPS > weak.after.TotalDPS)
    assert.deepStrictEqual(none.after, before)
  })

  test('applies a combat condition', async () => {
    const voracious = { passives: { add: [46060] } }
    const { variants: [without, leeching, both, wrong] } = await run([
      { name: 'without', changes: [voracious] },
      { name: 'leech', changes: [{ config: { conditionLeeching: true } }] },
      { name: 'both', changes: [{ config: { conditionLeeching: true } }, voracious] },
      { name: 'typo', changes: [{ config: { leeching: true } }] }
    ])
    assert.equal(without.after.Speed, leeching.after.Speed)
    assert.ok(both.after.Speed > leeching.after.Speed)
    assert.match(wrong.error, /conditionLeeching/)
  })

  test('applies shared conditions to the whole calculation', async () => {
    const { before, variants: [{ after }] } = await simulate({ xml, config: { conditionEnemyShocked: true }, variants: [{ name: 'nothing', changes: [] }] })
    const { before: calm } = await run([])
    assert.ok(before.TotalDPS > calm.TotalDPS)
    assert.deepStrictEqual(after, before)
  })

  test('moves an item to another slot', async () => {
    const { before, variants: [{ after, error }] } = await one({ slot: 'Ring 2', from: 'Ring 1' }, { slot: 'Ring 1', from: 'Ring 2' })
    assert.equal(error, undefined)
    assert.notDeepStrictEqual(after, before)
  })

  test('changes runes and the anoint', async () => {
    const { before, variants: [{ after }] } = await one({ slot: 'Gloves', runes: ['Perfect Body Rune'] })
    assert.ok(after.Life > before.Life)
    const shocked = { config: { conditionEnemyShocked: true } }
    const { variants: [without, anointed] } = await run([
      { name: 'without', changes: [shocked] },
      { name: 'with', changes: [shocked, { slot: 'Amulet', anoint: 'Frazzled' }] }
    ])
    assert.ok(anointed.after.TotalDPS > without.after.TotalDPS)
  })

  test('changes gems and their weapon sets', async () => {
    const { before, variants: [{ after, error }] } = await one({ skill: 'Charged Slash', remove: ['Elemental Armament II'] })
    assert.equal(error, undefined)
    assert.ok(after.TotalDPS < before.TotalDPS)
    const back = await one({ skill: 'Charged Slash', remove: ['Elemental Armament II'] }, { skill: 'Charged Slash', add: ['Elemental Armament II'] })
    assert.ok(Math.abs(back.variants[0].after.TotalDPS / before.TotalDPS - 1) < 0.001)
    const moved = await one({ skill: 'Charged Slash', sets: [3] })
    assert.notEqual(moved.variants[0].after.TotalDPS, before.TotalDPS)
  })

  test('takes a passive with its path and removes one with its dependents', async () => {
    const { variants: [{ points, after }], before } = await one({ passives: { add: [19598] } })
    assert.ok(points.added.includes(19598))
    assert.ok(after.Life > 0 && before.Life > 0)
    const removed = await one({ passives: { remove: [46060] } })
    assert.match(removed.variants[0].error, /46060/)
  })

  test('changes an attribute node', async () => {
    const { before, variants: [{ after }] } = await one({ passives: { attributes: { 2847: 'Dexterity' } } }, { passives: { attributes: { 8493: 'Dexterity' } } })
    assert.equal(after.Str + after.Dex, before.Str + before.Dex)
    assert.ok(after.Dex > before.Dex)
  })

  test('reports an impossible change without blocking the others', async () => {
    const { variants } = await run([
      { name: 'a', changes: [{ slot: 'Hat', item: sword(1) }] },
      { name: 'b', changes: [{ skill: 'Charged Slash', add: ['Not A Gem'] }] },
      { name: 'c', changes: [{ slot: 'Gloves', runes: ['Not A Rune'] }] },
      { name: 'd', changes: [{ unknown: true }] },
      { name: 'e', changes: [{ slot: 'Gloves', item: sword(1) }] },
      { name: 'f', changes: [{ slot: 'Weapon 1', item: `${sword(1)}\nText with no known effect` }] },
      { name: 'g', changes: [] }
    ])
    assert.match(variants[0].error, /Hat/)
    assert.match(variants[1].error, /Not A Gem/)
    assert.match(variants[2].error, /Not A Rune/)
    assert.match(variants[3].error, /unknown/)
    assert.match(variants[4].error, /Gloves/)
    assert.match(variants[5].error, /Text with no known/)
    assert.equal(variants[6].error, undefined)
  })

  test('ranks passives to take and to remove', async () => {
    const { passives } = await simulate({ xml, passives: { points: 3 } })
    assert.ok(passives.take.length)
    assert.ok(passives.take.every(({ path }) => path.length <= 3))
    assert.ok(passives.remove.length)
    assert.ok(!passives.remove.some(({ name }) => ['Iron Reflexes'].includes(name)))
    assert.ok(passives.remove.every(({ TotalDPS, TotalEHP }) => Number.isFinite(TotalDPS) && Number.isFinite(TotalEHP)))
  })

  test('changes the measured skill', async () => {
    const { before } = await simulate({ xml, variants: [], main: 'Thunderous Leap', set: 2 })
    const { before: slash } = await run([])
    assert.notEqual(before.TotalDPS, slash.TotalDPS)
    await assert.rejects(simulate({ xml, variants: [], main: 'Fireball' }), /Fireball/)
  })

  test('measures the level of the main skill and the levels lost above its cap', async () => {
    const levels = count => ({ slot: 'Weapon 1', item: `${sword(100)}\n+${count} to Level of all Melee Skills` })
    const { variants: [none, some, many] } = await run([
      { name: 'none', changes: [{ slot: 'Weapon 1', item: sword(100) }] },
      { name: 'some', changes: [levels(3)] },
      { name: 'many', changes: [levels(60)] }
    ])
    assert.equal(some.after.SkillLevel, none.after.SkillLevel + 3)
    assert.equal(some.after.SkillLevelOverCap, 0)
    assert.equal(many.after.SkillLevel, 40)
    assert.equal(many.after.SkillLevelOverCap, none.after.SkillLevel + 60 - 40)
  })

  test('warns about requirements, resistances and spirit', () => {
    const before = { Str: 155, ReqStr: 153, FireResist: 75, ChaosResist: 40, SpiritUnreserved: 4 }
    assert.deepStrictEqual(alerts(before, before), [])
    assert.deepStrictEqual(alerts(before, { Str: 140, ReqStr: 153, FireResist: 70, ChaosResist: 45, SpiritUnreserved: -6 }), [
      'Str 140 below the required 153',
      'FireResist 75 to 70',
      'spirit exceeded by 6'
    ])
  })

  test('warns below a minimum, even when the build was already below it', () => {
    const minimums = { FireResist: 75, LootRarity: 30 }
    assert.deepStrictEqual(alerts({ FireResist: 77, LootRarity: 34 }, { FireResist: 75, LootRarity: 30 }, minimums), [])
    assert.deepStrictEqual(alerts({ FireResist: 60, LootRarity: 20 }, { FireResist: 70, LootRarity: 25 }, minimums), ['FireResist 70 below the minimum 75', 'LootRarity 25 below the minimum 30'])
  })

  test('measures the rarity of items found', async () => {
    const ring = rarity => `Rarity: RARE\nTest\nGold Ring\nImplicits: 0\n${rarity}% increased Rarity of Items found`
    const { variants: [low, high] } = await run([5, 25].map(rarity => ({ name: `${rarity}`, changes: [{ slot: 'Ring 1', item: ring(rarity) }] })))
    assert.equal(high.after.LootRarity - low.after.LootRarity, 20)
  })

  test('names the enemies against which a gain becomes a loss', async () => {
    const dps = { None: [100, 95, 110], Boss: [100, 102, 110], Pinnacle: [100, 113, 110] }
    const asked = []
    const fake = async ({ config, variants }) => {
      asked.push(config.enemyIsBoss)
      const [before, ...after] = dps[config.enemyIsBoss]
      return { before: { TotalDPS: before, TotalEHP: 1 }, points: {}, variants: variants.map(({ name }, i) => ({ name, after: { TotalDPS: after[i], TotalEHP: 1 }, points: { added: [], removed: [] } })) }
    }
    const request = { config: { enemyIsBoss: 'Boss' }, variants: [{ name: 'rune' }, { name: 'gem' }] }
    const result = await compareEnemies(request, fake)
    assert.deepStrictEqual(asked.sort(), ['Boss', 'None', 'Pinnacle'])
    assert.deepStrictEqual(result.variants.map(({ reversed }) => reversed), [['DPS +2.0% against Boss, -5.0% against None'], []])
    assert.match(report(result).join('\n'), /WARNING: DPS \+2\.0% against Boss, -5\.0% against None/)
  })

  test('keeps only the changed stats', () => {
    assert.deepStrictEqual(changed({ Life: 100, Mana: 50 }, { Life: 120, Mana: 50 }), { Life: [100, 120] })
  })
})
