const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { juicyPieces } = require('./waystones.js')
const { tablets: settings, waystones: { juicy } } = require('../settings.json')
const { tabletPieces } = require('./tablets.js')
const { waystones, tablets } = require('./mods.json')

const template = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
const values = { ...juicyPieces(juicy), ...tabletPieces(settings) }
const searches = readSearches(template, values)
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
  assert.deepStrictEqual(searches.map(({ name }) => name), ['Juicy', 'Juicy Tablets', 'Breach Farm Waystones', 'Breach Farm Tablets'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches, a search that is too long and a missing value', () => {
  assert.throws(() => readSearches('# Empty', values), /No search/)
  assert.throws(() => readSearches(`### 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``, values), /Long is over 250/)
  assert.throws(() => readSearches(template, { ...values, juicyTablet: '' }), /Nothing to search in Juicy Tablets/)
  assert.throws(() => readSearches(template, { ...values, juicyRarity: undefined }), /juicyRarity/)
})

test('a tier 14 waystone is never Juicy', () => {
  assert.deepStrictEqual(matching(waystone({ tier: 14, pack: 40, item: 90 })), [])
})

test('the mods of a waystone never count, only its bonuses', () => {
  for (const mod of waystones) {
    assert.deepStrictEqual(matching(waystone({ mod })), [], mod)
    assert.deepStrictEqual(matching(waystone({ mod, pack: 30 })), ['Juicy'], mod)
  }
})

test('one big bonus or two good ones make a waystone Juicy, corrupted or not', () => {
  const levels = [
    [[], [{ pack: 29, item: 39, monster: 39, effect: 39 }, { pack: 19, item: 49, monster: 49, effect: 29 }, { drop: 155 }]],
    [['Juicy'], [{ pack: 30 }, { item: 50 }, { item: 100 }, { monster: 59 }, { effect: 40 }, { item: 40, pack: 20 }, { monster: 40, effect: 30 }]]
  ]
  for (const [expected, bonuses] of levels)
    for (const bonus of bonuses)
      for (const tier of [15, 16])
        for (const end of ['', 'Corrupted']) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), expected, JSON.stringify(bonus))
})

const JUICY = ['10% increased Rarity of Items found in Map', '12% increased Rarity of Items found in Map', '18% increased Monster Rarity', 'Map has 20% increased Monster Rarity', 'Map has 30% increased number of Rare Monsters', 'Map has 35% increased Magic Monsters', '6% increased Pack Size in Map', 'Monsters have 13% increased Effectiveness']
const LOW = ['9% increased Rarity of Items found in Map', 'Map has 17% increased Monster Rarity', 'Map has 29% increased number of Rare Monsters', 'Map has 34% increased Magic Monsters', '5% increased Pack Size in Map', 'Monsters have 12% increased Effectiveness']
const PLAIN = '35% increased Gold found in Map'
const EFFECTS = {
  Breach: 'Adds an Otherworldy Breach to a Map',
  Expedition: 'Adds a Kalguuran Expedition to a Map',
  Delirium: 'Adds a Mirror of Delirium to a Map',
  Ritual: 'Adds Ritual Altars to a Map',
  Abyss: 'Adds Abysses to a Map',
  Irradiated: 'Adds Irradiated to a Map',
  Overseer: 'Empowers the Map Boss of a Map',
  Temple: 'Adds Vaal Beacons to a Map'
}

test('a tablet is Juicy with a good roll of a stat of the map, whatever the type', () => {
  for (const [type, effect] of Object.entries(EFFECTS))
    for (const end of ['', 'Corrupted']) {
      const level = mods => matching(tablet(mods, { type, effect, end }))
      for (const mod of ['', PLAIN, ...LOW]) assert.deepStrictEqual(level(mod), [], `${type} ${mod}`)
      for (const mod of JUICY) assert.deepStrictEqual(level(`${PLAIN}\n${mod}`), ['Juicy Tablets'], `${type} ${mod}`)
    }
})

test('the mods of a mechanic never make a tablet Juicy', () => {
  const juicy = tablets.filter(mod => matching(tablet(mod)).includes('Juicy Tablets'))
  assert.deepStrictEqual(juicy, ['12% increased Rarity of Items found in Map', 'Monsters have 15% increased Effectiveness', 'Map has 20% increased Monster Rarity', 'Map has 35% increased number of Rare Monsters', 'Map has 40% increased Magic Monsters', '7% increased Pack Size in Map'])
})

test('a unique tablet matches no search', () => {
  assert.deepStrictEqual(matching(tablet('Map also counts as a Water Map', { rarity: 'Unique\nThe Grand Project', type: 'Irradiated', end: '' })), [])
})

test('a Breach Farm waystone is tier 15 with six mods, 50% Item Rarity and 20% Monster Effectiveness', () => {
  const farm = options => matching(waystone(options)).includes('Breach Farm Waystones')
  const good = { item: 50, effect: 20 }
  for (const options of [good, { item: 100, effect: 100 }, { ...good, end: 'Corrupted' }]) assert.ok(farm(options), JSON.stringify(options))
  for (const change of [{ item: 49 }, { effect: 19 }, { item: 49, monster: 90 }, { tier: 14 }, { tier: 16 }, { revives: 1 }]) assert.ok(!farm({ ...good, ...change }), JSON.stringify(change))
})

test('a Breach Farm tablet has the Unstable Breaches mod and two of the four ideal mods', () => {
  const farm = (mods, options) => matching(tablet(mods.join('\n'), options)).includes('Breach Farm Tablets')
  const needed = 'Unstable Breaches in Map spawn 2 additional Rare Monsters when Stabilised'
  const ideal = ['Monsters have 10% increased Effectiveness', '5% increased Effectiveness of Rare Breach Monsters in Map', '8% increased Rarity of Items found in Map', 'Map has 1 additional random Modifier']
  const others = tablets.filter(mod => mod !== needed && !/^Abyssal|^Monsters have|of Rare Breach|Rarity of Items found|random Mod/.test(mod))
  assert.ok(!farm([needed]))
  for (const [i, mod] of ideal.entries()) {
    for (const other of others) assert.ok(!farm([needed, mod, other]), `${mod} ${other}`)
    for (const second of ideal.slice(i + 1)) {
      for (const end of ['', 'Corrupted']) assert.ok(farm([needed, mod, second], { end }), `${mod} ${second}`)
      assert.ok(!farm([mod, second]), `${mod} ${second}`)
    }
  }
})
