const { test, describe } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { compare, measure, rank, remember, openAdvice, goalLines } = require('./target.js')
const { extract } = require('./extract.js')

const rare = (slot, ...affixes) => ({ slot, lines: ['Rarity: RARE', 'Test', 'Base', ...affixes], affixes })
const unique = (slot, name, ...affixes) => ({ slot, lines: ['Rarity: UNIQUE', name, 'Base', ...affixes], affixes })
const character = (items, skills = []) => ({ items, skills })
const amulet = {
  priorities: ['+3 to Level of all Melee Skills', '+100 to maximum Life'],
  acceptable: [{ count: 2, stats: ['20% increased Rarity of Items found', '50% increased Armour', '+50 to Spirit'] }]
}

describe('match with the target', () => {
  test('counts priorities for 60% and the best acceptable affixes for 40%', () => {
    const { slots: [slot] } = compare(character([rare('Amulet', '+3 to Level of all Melee Skills', '+50 to maximum Life', '20% increased Rarity of Items found', '10 Life Regeneration per second')]), { slots: { Amulet: amulet } })
    assert.equal(Math.round(slot.match * 100), 65)
    assert.deepEqual(slot.priorities, [['+3 to Level of all Melee Skills', 1], ['+100 to maximum Life', 0.5]])
  })

  test('gives 100% to the finished piece and never more', () => {
    const { slots: [{ match }] } = compare(character([rare('Amulet', '+4 to Level of all Melee Skills', '+100 to maximum Life', '50% increased Armour', '+50 to Spirit')]), { slots: { Amulet: amulet } })
    assert.equal(match, 1)
  })

  test('uses an affix once, even when several stats accept it', () => {
    const belt = { priorities: [['+40% to Fire Resistance', '+40% to Cold Resistance']], acceptable: [{ count: 1, stats: ['+40% to Fire Resistance', '+40% to Cold Resistance'] }] }
    const { slots: [{ match }] } = compare(character([rare('Belt', '+40% to Fire Resistance')]), { slots: { Belt: belt } })
    assert.equal(Math.round(match * 100), 60)
  })

  test('takes the average of a damage range', () => {
    const { slots: [{ match }] } = compare(character([rare('Gloves', 'Adds 2 to 28 Lightning damage to Attacks')]), { slots: { Gloves: { priorities: ['Adds 5 to 55 Lightning damage to Attacks'] } } })
    assert.equal(match, 0.5)
  })

  test('asks for the unique itself, then for its rolls', () => {
    const target = { slots: { Belt: { unique: 'Mageblood' }, 'Jewel 1': { unique: 'Prism of Belief', priorities: ['+3 to Level of all Charged Slash Skills'] } } }
    const { slots } = compare(character([rare('Belt', '+100 to maximum Life'), unique('Jewel', 'Prism of Belief', '+1 to Level of all Charged Slash Skills')]), target)
    assert.deepEqual(slots.map(({ match }) => Math.round(match * 100)), [0, 33])
  })

  test('recognises a foil unique', () => {
    const { slots: [{ match }] } = compare(character([{ slot: 'Belt', lines: ['Rarity: RELIC', 'Mageblood', 'Base'], affixes: [] }]), { slots: { Belt: { unique: 'Mageblood' } } })
    assert.equal(match, 1)
  })

  test('gives an affix to the priority that has no other choice', () => {
    const { slots: [{ match }] } = compare(character([rare('Belt', '+45% to Fire Resistance', '+45% to Cold Resistance')]), { slots: { Belt: { priorities: [['+45% to Fire Resistance', '+45% to Cold Resistance'], '+45% to Fire Resistance'] } } })
    assert.equal(match, 1)
  })

  test('counts a hybrid affix once', () => {
    const helmet = { acceptable: [{ count: 2, stats: ['+40 to Armour / +30 to maximum Life', '+100 to maximum Mana'] }] }
    const { slots: [{ match }] } = compare(character([rare('Helmet', '+40 to Armour', '+15 to maximum Life')]), { slots: { Helmet: helmet } })
    assert.equal(match, 0.375)
  })

  test('compares one additional projectile with several', () => {
    const { slots: [{ match }] } = compare(character([rare('Weapon 1', 'Loads an additional bolt')]), { slots: { 'Weapon 1': { priorities: ['Loads 2 additional bolts'] } } })
    assert.equal(match, 0.5)
  })

  test('accepts the final unique of a slot whose current step is a rare', () => {
    const { slots: [{ match }] } = compare(character([unique('Belt', 'Mageblood')]), { slots: { Belt: { ...amulet, next: 'Mageblood' } } })
    assert.equal(match, 1)
  })
})

describe('whole character', () => {
  const leech = 'Leech 8% of Physical Attack Damage as Mana'
  const rings = { slots: { 'Ring 1': { priorities: ['+100 to maximum Life'] }, 'Ring 2': { unique: "Ventor's Gamble" } } }

  test('matches rings in either order, and says which worn ring to replace', () => {
    const { slots } = compare(character([unique('Ring 1', "Ventor's Gamble"), rare('Ring 2', '+50 to maximum Life')]), rings)
    assert.deepEqual(slots.map(({ slot, wornSlot, match }) => [slot, wornSlot, match]), [['Ring 1', 'Ring 2', 0.5], ['Ring 2', 'Ring 1', 1]])
  })

  test('lists the worn pieces without a target', () => {
    const { slots: [{ match }], undefined: missing } = compare(character([rare('Weapon 1'), rare('Amulet', '+100 to maximum Life')]), { slots: { Amulet: { priorities: ['+100 to maximum Life'] } } })
    assert.deepEqual(missing, ['Weapon 1'])
    assert.equal(match, 1)
  })

  test('lists a second ring without a target', () => {
    const { undefined: missing } = compare(character([rare('Ring 1', '+100 to maximum Life'), rare('Ring 2')]), { slots: { 'Ring 1': { priorities: ['+100 to maximum Life'] } } })
    assert.deepEqual(missing, ['Ring 2'])
  })

  test('stays fast with many jewels', () => {
    const jewels = Array.from({ length: 8 }, (_, i) => rare('Jewel', `${i + 1}% increased Armour`))
    const slots = Object.fromEntries(jewels.map((_, i) => [`Jewel ${i}`, { priorities: ['12% increased Armour'] }]))
    const start = performance.now()
    compare(character(jewels), { slots })
    assert.ok(performance.now() - start < 1000)
  })

  test('checks the rules shared by several slots', () => {
    const rules = [{ name: 'Mana Leech', stats: [leech], slots: ['Gloves', 'Ring'], count: 1 }, { name: 'Spirit', stats: ['+50 to Spirit'], slots: ['Amulet', 'Body Armour'], count: 1 }]
    const { rules: result } = compare(character([rare('Ring 2', 'Leech 6% of Physical Attack Damage as Mana'), rare('Helmet', '+50 to Spirit')]), { slots: {}, rules })
    assert.deepEqual(result, [{ name: 'Mana Leech', have: 1, count: 1 }, { name: 'Spirit', have: 0, count: 1 }])
  })

  test('gives the supports to add and to remove', () => {
    const skills = [{ sets: [1], gems: ['Berserk 18/20'] }, { sets: [1], gems: ['Charged Slash 19/20', 'Rage III 1', 'Close Combat II 1'] }]
    const gems = { 'Charged Slash': ['Close Combat II', 'Rapid Attacks II'], Berserk: ['Vitality II'], Intimidate: ['Tireless'] }
    const { gems: result } = compare(character([], skills), { slots: {}, gems })
    assert.deepEqual(result, [
      { skill: 'Charged Slash', add: ['Rapid Attacks II'], remove: ['Rage III'] },
      { skill: 'Berserk', add: ['Vitality II'], remove: [] },
      { skill: 'Intimidate', absent: true, add: ['Tireless'], remove: [] }
    ])
  })
})

describe('gains', { concurrency: 4 }, () => {
  const xml = fs.readFileSync(path.join(__dirname, 'fixtures', 'build.xml'), 'utf8')
  const requested = async (worn, target) => {
    const asked = {}
    const same = { TotalDPS: 1, TotalEHP: 1 }
    await measure({ tree: { nodes: '' }, ...worn }, target, compare(worn, target), async ({ variants }) => {
      for (const { name, changes } of variants) asked[name] = changes
      return { before: same, variants: variants.map(({ name }) => ({ name, after: same })) }
    })
    return asked
  }
  const item = (base, ...lines) => ['Rarity: RARE', 'Test', base, 'Implicits: 0', ...lines].join('\n')

  test('ranks the slots by what the finished piece brings, then measures them together', async () => {
    const target = {
      slots: {
        Amulet: { priorities: ['+10 to maximum Life'], changes: [{ slot: 'Amulet', item: item('Gold Amulet', '+10 to maximum Life') }] },
        'Weapon 1': { priorities: ['179% increased Physical Damage'], changes: [{ slot: 'Weapon 1', item: item('Holy Longsword', '179% increased Physical Damage', 'Adds 51 to 86 Physical Damage', '28% increased Attack Speed') }] },
        Belt: { unique: 'Mageblood' }
      }
    }
    const { ranking, before, all } = await measure(extract(xml), target, compare(extract(xml), target))
    assert.deepEqual(ranking.map(({ slot }) => slot), ['Weapon 1', 'Amulet'])
    assert.ok(ranking[0].dps > 0.2)
    assert.ok(all.TotalDPS > before.TotalDPS)
  })

  test('puts a ring in the slot of the ring it replaces', async () => {
    const target = { slots: { 'Ring 1': { priorities: ['+100 to maximum Life'], changes: [{ slot: 'Ring 1', item: 'x' }] }, 'Ring 2': { unique: "Ventor's Gamble" } } }
    const asked = await requested(character([unique('Ring 1', "Ventor's Gamble"), rare('Ring 2', '+50 to maximum Life')]), target)
    assert.deepEqual(asked['Ring 1'], [{ slot: 'Ring 2', item: 'x' }])
  })

  test('gives two finished rings two different slots', async () => {
    const target = { slots: { 'Ring 1': { priorities: ['+100 to maximum Life'], changes: [{ slot: 'Ring 1', item: 'x' }] }, 'Ring 2': { priorities: ['+40 to Strength'], changes: [{ slot: 'Ring 2', item: 'y' }] } } }
    const { all } = await requested(character([rare('Ring 1', '+40 to Strength')]), target)
    assert.deepEqual(all, [{ slot: 'Ring 2', item: 'x' }, { slot: 'Ring 1', item: 'y' }])
  })

  test('moves the jewel of the target socket when the replaced jewel sits elsewhere', async () => {
    const target = { slots: { 'Jewel 7': { unique: 'Prism of Belief', changes: [{ slot: 'Jewel 7', item: 'x' }] } } }
    const worn = [{ ...unique('Jewel', 'Prism of Belief'), node: '5' }, { ...rare('Jewel'), node: '7' }]
    const asked = await requested(character(worn), target)
    assert.deepEqual(asked['Jewel 7'], [{ slot: 'Jewel 5', from: 'Jewel 7' }, { slot: 'Jewel 7', item: 'x' }])
    assert.deepEqual(asked.all, [{ slot: 'Jewel 7', item: 'x' }])
  })

  test('keeps the final unique once it is worn', async () => {
    const target = { slots: { Belt: { ...amulet, next: 'Mageblood', changes: [{ slot: 'Belt', item: 'x' }] } } }
    assert.deepEqual(await requested(character([unique('Belt', 'Mageblood')]), target), { all: [] })
  })

  test('skips the supports and passives already changed', async () => {
    const finish = [{ skill: 'Charged Slash', remove: ['Rage III'], add: ['Rapid Attacks II', 'Close Combat II'] }, { passives: { remove: [5, 6], add: [7] } }]
    const worn = { ...character([], [{ sets: [1], gems: ['Charged Slash 19/20', 'Rapid Attacks II 1'] }]), tree: { nodes: '6,8' } }
    const { all } = await requested(worn, { slots: {}, finish })
    assert.deepEqual(all, [{ skill: 'Charged Slash', remove: [], add: ['Close Combat II'] }, { passives: { remove: [6], add: [7] } }])
  })

  test('still ranks the slots when the finished build cannot be simulated', async () => {
    const target = { slots: { Amulet: { ...amulet, changes: [{ slot: 'Amulet', item: 'x' }] } } }
    const worn = character([rare('Amulet')])
    const { all, error, ranking } = await measure(worn, target, compare(worn, target), async ({ variants }) => ({
      before: { TotalDPS: 0, TotalEHP: 10 },
      variants: variants.map(({ name }) => name === 'all' ? { name, error: 'broken' } : { name, after: { TotalDPS: 0, TotalEHP: 11 } })
    }))
    assert.equal(all, undefined)
    assert.equal(error, 'broken')
    assert.deepEqual(ranking.map(({ dps, ehp }) => [dps, +ehp.toFixed(2)]), [[0, 0.1]])
  })

  test('keeps one entry per day, with the advice already given', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'poe-test-')), 'history.json')
    assert.deepEqual(openAdvice(file), [])
    const advice = [{ what: 'Gold Amulet', state: 'open' }, { what: 'Panther Idol', state: 'done' }]
    fs.writeFileSync(file, JSON.stringify([{ date: '2026-01-01', dps: 1, advice }, { date: '2026-01-02', dps: 2, advice: [{ what: 'Level 20', state: 'open' }] }]))
    assert.deepEqual(remember(file, { date: '2026-01-02', dps: 3 }), { date: '2026-01-01', dps: 1, advice })
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8'))[1], { date: '2026-01-02', dps: 3, advice: [{ what: 'Level 20', state: 'open' }] })
    assert.deepEqual(openAdvice(file), ['2026-01-01: Gold Amulet', '2026-01-02: Level 20'])
  })

  test('ranks by the first stat of the player, then by DPS and EHP, and puts losses last', () => {
    const entry = (slot, dps, ehp, first) => ({ slot, dps, ehp, first })
    const list = [entry('sword', 0.2, 0, 0), entry('greedy', -0.1, 0.3, 40), entry('ring', 0.01, 0, 18), entry('amulet', 0.1, 0, 18), { slot: 'broken', error: 'x' }]
    assert.deepEqual(rank(list).map(({ slot }) => slot), ['amulet', 'ring', 'sword', 'greedy', 'broken'])
  })

  test('follows the goals of the finished build without any warning', () => {
    const goals = { SkillLevel: 40, LootRarity: 100 }
    assert.deepEqual(goalLines(goals, { SkillLevel: 27, SkillLevelOverCap: 0, LootRarity: 34 }, { SkillLevel: 40, SkillLevelOverCap: 3, LootRarity: 90 }), [
      'REACHED SkillLevel: 27 now, 40 finished, goal 40, 3 lost above the cap',
      'SHORT LootRarity: 34 now, 90 finished, goal 100'
    ])
    assert.deepEqual(goalLines(goals, { SkillLevel: 27, LootRarity: 34 }), ['SHORT SkillLevel: 27 now, goal 40', 'SHORT LootRarity: 34 now, goal 100'])
    assert.deepEqual(goalLines(undefined, {}), [])
  })

  test('uses the minimums and the first stat of the target', async () => {
    const target = { first: 'LootRarity', simulation: { minimums: { FireResist: 75 } }, slots: { Amulet: { ...amulet, changes: [{ slot: 'Amulet', item: 'x' }] } } }
    const worn = character([rare('Amulet')])
    const { ranking: [found] } = await measure(worn, target, compare(worn, target), async ({ variants }) => ({
      before: { TotalDPS: 1, TotalEHP: 1, LootRarity: 34, FireResist: 70 },
      variants: variants.map(({ name }) => ({ name, after: { TotalDPS: 1, TotalEHP: 1, LootRarity: 52, FireResist: 72 } }))
    }))
    assert.equal(found.first, 18)
    assert.deepEqual(found.alerts, ['FireResist 72 below the minimum 75'])
  })
})
