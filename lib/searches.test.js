const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { waystones } = require('./mods.json')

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

test('reads every search, under the game limit', () => {
  assert.deepStrictEqual(searches.map(({ name }) => name), ['Good Breach Waystones', 'Juicy Breach Waystones'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches and a search that is too long', () => {
  assert.throws(() => readSearches('# Empty'), /No search/)
  assert.throws(() => readSearches(`### 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``), /Long is over 250/)
})

test('a waystone counts from tier 15, with six mods, from its bonuses', () => {
  for (const mod of waystones)
    for (const tier of [15, 16]) {
      const names = options => matching(waystone({ mod, tier, ...options }))
      for (const bonus of [{ item: 30, effect: 20 }, { item: 100, effect: 100 }])
        for (const end of ['', 'Corrupted']) assert.deepStrictEqual(names({ ...bonus, end }), ['Good Breach Waystones', 'Juicy Breach Waystones'], mod)
      for (const bonus of [{ item: 20, effect: 10 }, { item: 29, effect: 20 }, { item: 30, effect: 19 }]) assert.deepStrictEqual(names(bonus), ['Good Breach Waystones'], mod)
      for (const bonus of [{ item: 19, effect: 10, monster: 90 }, { item: 20, effect: 9 }]) assert.deepStrictEqual(names(bonus), [], mod)
      assert.deepStrictEqual(names({ item: 90, effect: 90, revives: 1, end: 'Corrupted' }), [], mod)
      assert.deepStrictEqual(names({ item: 90, effect: 90, tier: 14, end: 'Corrupted' }), [], mod)
    }
})
