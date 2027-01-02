const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { waystones, tablets } = require('./mods.json')

const template = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
const searches = readSearches(template)
const matching = text => searches.filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => new RegExp(part, 'i').test(text))).map(({ name }) => name)

const waystone = ({ rarity = 'Rare', tier = 15, revives = 0, pack = 14, item = 12, monster = 19, effect = 13, drop = 60, mod = waystones[0], end = '' }) => `Rarity: ${rarity}
Waystone (Tier ${tier})
Revives Available: ${revives} (augmented)
Item Rarity: +${item}% (augmented)
Pack Size: +${pack}% (augmented)
Monster Rarity: +${monster}% (augmented)
Monster Effectiveness: +${effect}% (augmented)
Waystone Drop Chance: +${drop}% (augmented)
${mod}
${end}`

const tablet = (mod, { rarity = 'Rare', type = 'Breach', effect = 'Adds an Otherworldy Breach to a Map', end = 'Corrupted' } = {}) => `Item Class: Tablet
Rarity: ${rarity}
${type} Tablet
Item Level: 80
10 uses remaining
${effect}
${mod}
Can be used in a personal Map Device to add modifiers to a Map.
${end}`

test('reads every search, under the game limit', () => {
  assert.deepStrictEqual(searches.map(({ name }) => name), ['Good Breach', 'Juicy Breach', 'Good Wraeclast', 'Juicy Wraeclast'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches and a search that is too long', () => {
  assert.throws(() => readSearches('# Empty'), /No search/)
  assert.throws(() => readSearches(`### 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``), /Long is over 250/)
})

const ALL = ['Good Breach', 'Juicy Breach', 'Good Wraeclast', 'Juicy Wraeclast']

test('a waystone counts from tier 15, with six mods, from its bonuses', () => {
  for (const mod of waystones)
    for (const tier of [15, 16]) {
      const names = options => matching(waystone({ mod, tier, ...options }))
      for (const bonus of [{ item: 50, effect: 20 }, { item: 100, effect: 100 }]) {
        assert.deepStrictEqual(names({ ...bonus, end: 'Corrupted' }), ALL, mod)
        assert.deepStrictEqual(names(bonus), ALL.slice(0, 3), mod)
      }
      for (const bonus of [{ item: 30, effect: 10 }, { item: 49, effect: 20 }, { item: 50, effect: 19 }]) assert.deepStrictEqual(names(bonus), ['Good Breach', 'Good Wraeclast'], mod)
      for (const bonus of [{ item: 29, effect: 10, monster: 90 }, { item: 30, effect: 9 }]) assert.deepStrictEqual(names(bonus), ['Good Wraeclast'], mod)
      assert.deepStrictEqual(names({ item: 90, effect: 90, revives: 1, end: 'Corrupted' }), [], mod)
      assert.deepStrictEqual(names({ item: 90, effect: 90, tier: 14, end: 'Corrupted' }), [], mod)
    }
})

const NEEDED = 'Unstable Breaches in Map spawn 2 additional Rare Monsters when Stabilised'
const IDEAL = ['Monsters have 10% increased Effectiveness', '5% increased Effectiveness of Rare Breach Monsters in Map', '8% increased Rarity of Items found in Map', 'Map has 1 additional random Modifiers']
const OTHERS = tablets.filter(mod => mod !== NEEDED && !/^Abyssal|^Monsters have|of Rare Breach|Rarity of Items found|random Mod/.test(mod))

test('a Breach tablet needs the Unstable Breaches mod, with one ideal mod for Good and two for Juicy', () => {
  const names = (...mods) => matching(tablet(mods.join('\n')))
  for (const other of ['', ...OTHERS]) assert.deepStrictEqual(names(NEEDED, other), [], other)
  for (const [i, mod] of IDEAL.entries()) {
    for (const other of ['', ...OTHERS]) assert.deepStrictEqual(names(NEEDED, mod, other), ['Good Breach'], `${mod} ${other}`)
    for (const second of IDEAL.slice(i + 1)) {
      assert.deepStrictEqual(names(NEEDED, mod, second), ['Good Breach', 'Juicy Breach'], `${mod} ${second}`)
      assert.deepStrictEqual(names(mod, second), [], `${mod} ${second}`)
      assert.deepStrictEqual(names(NEEDED.replace('2', '1'), mod, second), [], `${mod} ${second}`)
    }
  }
})

test('Wraeclast Besieged is Good from 3 additional Rare Monsters and Juicy with 5', () => {
  const names = count => matching(tablet(`Breach Hives in Map have 5 additional waves of Hiveborn Monsters\nBreaches in Map have 20% reduced Pack Size\nUnstable Breaches in Map take 120 additional seconds to collapse after timer is filled\nUnstable Breaches in Map spawn ${count} additional Rare Monsters when Stabilised`, { rarity: 'Unique\nWraeclast Besieged' }))
  assert.deepStrictEqual([2, 3, 4, 5].map(names), [[], ['Good Breach'], ['Good Breach'], ['Good Breach', 'Juicy Breach']])
})

test('an Irradiated tablet needs the Waystones mod, and Monster Effectiveness to be Juicy', () => {
  const names = (mods, type = 'Irradiated') => matching(tablet(mods.join('\n'), { type, effect: 'Adds Irradiated to a Map' }))
  const quantity = '30% increased Quantity of Waystones found in Map'
  assert.deepStrictEqual(names([quantity]), ['Good Wraeclast'])
  assert.deepStrictEqual(names([quantity, IDEAL[0]]), ['Good Wraeclast', 'Juicy Wraeclast'])
  for (const other of tablets.filter(mod => !/Waystones found|Breach/.test(mod))) assert.deepStrictEqual(names([IDEAL[0], other]), [], other)
  assert.deepStrictEqual(matching(tablet(`${quantity}\n${IDEAL[0]}`)), [])
})
