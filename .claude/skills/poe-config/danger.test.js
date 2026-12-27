const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { simulate } = require('../../../lib/simulate.js')
const { maxHit, normalHits, check, choose, kept, describe } = require('./danger.js')
const { pools, mods } = require('./mods.json')

const TYPES = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos']
const named = (...names) => names.map(wanted => mods.find(({ name }) => name === wanted))
const defenses = (changes = {}) => ({
  bossHit: 2100,
  types: Object.fromEntries(TYPES.map(type => [type, {
    life: 2400,
    armour: type === 'Chaos' ? 0 : 12000,
    reduction: 0,
    reductionMax: 90,
    resistance: type === 'Physical' ? 0 : 80,
    resistanceMax: type === 'Physical' ? 0 : 75,
    multiplier: 1,
    flat: 0,
    split: { [type]: 100 },
    ...changes[type]
  }]))
})
const reference = normalHits(defenses())
const strong = Object.fromEntries(TYPES.map(type => [type, { life: 9000 }]))

test('computes the maximum hit from life, resistances and armour', () => {
  assert.strictEqual(maxHit(defenses(), 'Chaos', [], { crit: 0 }), 9600)
  assert.strictEqual(maxHit(defenses({ Physical: { armour: 0 } }), 'Physical', [], { crit: 0 }), 2400)
  const hit = maxHit(defenses(), 'Physical', [], { crit: 0 })
  assert.ok(Math.abs(hit * (1 - 12000 / (12000 + 10 * hit)) - 2400) < 2)
})

test('applies each mod to the right damage type', () => {
  const without = type => maxHit(defenses(), type, [])
  const after = (type, name) => maxHit(defenses(), type, named(name))
  for (const type of TYPES) for (const name of ['monster damage', 'monster crits', 'shocked ground']) assert.ok(after(type, name) < without(type), `${name} ${type}`)
  assert.strictEqual(after('Physical', 'lower maximum resistances'), without('Physical'))
  assert.ok(after('Chaos', 'lower maximum resistances') < without('Chaos'))
  assert.strictEqual(after('Chaos', 'elemental penetration'), without('Chaos'))
  assert.ok(after('Fire', 'elemental penetration') < without('Fire'))
  assert.strictEqual(after('Chaos', 'Elemental Weakness curse'), without('Chaos'))
  assert.ok(after('Cold', 'Elemental Weakness curse') < without('Cold'))
  assert.ok(after('Physical', "armour break") < without('Physical'))
})

test('overcapped resistance absorbs Elemental Weakness', () => {
  const rich = defenses({ Fire: { resistance: 105 } })
  assert.strictEqual(maxHit(rich, 'Fire', named('Elemental Weakness curse')), maxHit(rich, 'Fire', []))
})

test('survives the boss hit first', () => {
  const { chosen, worst } = choose(defenses(), mods, { ignored: ['shocked ground'], current: [], reference: { ...reference, Fire: reference.Fire * 5 } })
  assert.deepStrictEqual(chosen.map(({ name }) => name), ['monster damage', 'monster crits'])
  assert.ok(worst >= 2100)
})

test('physical below the rest but normal among peers is not a weakness', () => {
  const solid = defenses(strong)
  const { late } = choose(solid, mods, { ignored: ['shocked ground'], current: [], reference: { ...normalHits(solid), Fire: normalHits(solid).Fire * 2 } })
  assert.ok(normalHits(solid).Physical < normalHits(solid).Fire)
  assert.strictEqual(late, 'Fire')
})

test('discards a mod that hurts the type that would die', () => {
  for (const type of ['Physical', 'Fire', 'Chaos']) {
    let life = 9000
    let solid, chosen
    do {
      life -= 100
      solid = defenses({ ...strong, [type]: { life } })
      chosen = choose(solid, mods, { ignored: ['shocked ground'], current: [], reference: normalHits(solid) }).chosen
    } while (!chosen.length)
    assert.strictEqual(chosen.length, 1)
    assert.ok(maxHit(solid, type, chosen) < maxHit(solid, type, []), type)
  }
})

test('discards nothing when the character already survives the boss hit', () => {
  const tank = defenses(Object.fromEntries(TYPES.map(type => [type, { life: 50000 }])))
  assert.strictEqual(choose(tank, mods, { ignored: [], current: named('monster damage'), reference }).chosen.length, 0)
})

test('keeps the current mods when the gain is nearly equal', () => {
  const options = { ignored: ['shocked ground'], reference }
  const [damage, crit] = named('monster damage', 'monster crits')
  const twin = { ...damage, name: 'twin', effect: { damage: 18 } }
  const all = [...mods, twin]
  const left = all.filter(mod => mod !== crit && mod !== twin && mod.name !== 'shocked ground')
  const bossHit = maxHit(defenses(), 'Physical', left.filter(({ name }) => ['monster damage', 'armour break', 'extra fire damage'].includes(name))) - 100
  assert.deepStrictEqual(choose({ ...defenses(), bossHit }, all, { ...options, current: [crit, twin] }).chosen, [crit, twin])
  assert.deepStrictEqual(choose(defenses(), mods, { ...options, current: named('lower maximum resistances', 'elemental penetration') }).chosen, [damage, crit])
})

test('never discards an ignored mod', () => {
  const { chosen } = choose(defenses(), mods, { ignored: ['monster damage'], current: named('monster damage'), reference })
  assert.ok(!chosen.some(({ name }) => name === 'monster damage'))
  assert.throws(() => choose(defenses(), mods, { ignored: ['typo'], current: [], reference }), /Unknown mod: typo/)
})

test('names the affected damage type only once', () => {
  const [damage, crit] = named('monster damage', 'monster crits')
  const chaos = named('extra chaos damage')[0]
  const lines = describe(defenses({ Physical: { armour: 0 } }), [damage], { chosen: [damage, crit], late: 'Physical', worst: 1000, safe: false }, { characters: 9, hits: reference })
  assert.match(lines[0], /^kept: monster damage, maximum hit /)
  assert.match(lines[1], /^added: monster crits/)
  for (const line of describe(defenses(), [], { chosen: [damage, crit, chaos], late: 'Chaos', worst: 3000, safe: true }, { characters: 9, hits: reference }).slice(0, 3)) assert.strictEqual(line.match(/chaos \d/g).length, 1, line)
})

test('discards as many mods as needed to survive every kept waystone', () => {
  const weak = defenses(Object.fromEntries(TYPES.map(type => [type, { life: 1900 }])))
  const { chosen, worst, safe } = choose(weak, mods, { ignored: ['shocked ground'], current: named('monster damage', 'monster crits'), reference })
  assert.ok(chosen.length > 2)
  assert.ok(worst >= 2100)
  assert.strictEqual(safe, true)
})

test('says when no choice is enough', () => {
  const doomed = defenses(Object.fromEntries(TYPES.map(type => [type, { life: 800 }])))
  const choice = choose(doomed, mods, { ignored: ['shocked ground'], current: [], reference })
  assert.strictEqual(choice.safe, false)
  assert.ok(describe(doomed, [], choice, { characters: 9, hits: reference }).some(line => /^IMPOSSIBLE: /.test(line)))
  assert.ok(!describe(defenses(), [], { chosen: [], late: 'Fire', worst: 3000, safe: true }, { characters: 9, hits: reference }).some(line => /IMPOSSIBLE/.test(line)))
})

test('never keeps the current mods when they let a boss hit kill', () => {
  const { chosen, safe } = choose(defenses(), mods, { ignored: ['shocked ground'], current: named('monster damage', 'lower maximum resistances'), reference })
  assert.strictEqual(safe, true)
  assert.deepStrictEqual(chosen.map(({ name }) => name), ['monster damage', 'monster crits'])
})

test('gives the share of 6-mod waystones kept', () => {
  assert.strictEqual(kept(pools, []), 100)
  assert.strictEqual(kept(pools, named('monster damage', 'monster crits')), 63)
  assert.strictEqual(kept(pools, named('monster damage', 'shocked ground')), 64)
})

test('each pattern matches a single mod', () => {
  const others = ['Monsters take 30% reduced Extra Damage from Critical Hits', 'Monsters have 33% chance to Poison on Hit', '+34% Monster Elemental Resistances', '25% more Monster Life', 'Monsters are Armoured', 'Players are periodically Cursed with Enfeeble', 'Players gain 35% reduced Flask Charges', 'Area has patches of Chilled Ground', '25% more Magic and Rare Monsters', 'Monster Rarity: +50%', 'Rare Monsters have 25% more chance of Monster Modifiers']
  for (const { pattern, example } of mods) {
    const texts = [...mods.map(mod => mod.example), ...others].filter(text => new RegExp(pattern, 'i').test(text))
    assert.deepStrictEqual(texts, [example], pattern)
  }
})

test('matches the maximum hits of Path of Building', async () => {
  const xml = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'lib', 'fixtures', 'build.xml'), 'utf8')
  const { defenses } = await simulate({ xml, defenses: true })
  assert.ok(defenses.bossHit > 1000)
  check(defenses)
  assert.throws(() => check({ ...defenses, types: { ...defenses.types, Fire: { ...defenses.types.Fire, maxHit: 1 } } }), /Fire/)
})
