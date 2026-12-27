const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { trash } = require('./settings.json')
const { waystones, tablets } = require('./fixtures/mods.json')

const template = fs.readFileSync(path.join(__dirname, 'searches.md'), 'utf8')
const searches = readSearches(template, trash)
const matching = (text, list = searches) => list.filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => part.startsWith('!')
  ? !new RegExp(part.slice(1), 'i').test(text)
  : new RegExp(part, 'i').test(text))).map(({ name }) => name)
const isTrash = mod => trash.some(({ piece }) => new RegExp(piece, 'i').test(mod))
const TRASH = waystones.filter(isTrash)
const SAFE = waystones.filter(mod => !isTrash(mod))

const waystone = ({ rarity = 'Rare', tier = 15, revives = 0, pack = 14, item = 12, monster = 19, effect = 13, mod = SAFE[0], end = '' }) => `Rarity: ${rarity}
Waystone (Tier ${tier})
Revives Available: ${revives} (augmented)
Item Rarity: +${item}% (augmented)
Pack Size: +${pack}% (augmented)
Monster Rarity: +${monster}% (augmented)
Monster Effectiveness: +${effect}% (augmented)
${mod}
${end}`

const tablet = (mod, { rarity = 'Magic', type = 'Breach', effect = 'Adds an Otherworldy Breach to a Map' } = {}) => `Item Class: Tablet
Rarity: ${rarity}
${type} Tablet
Item Level: 80
10 uses remaining
${effect}
${mod}
Can be used in a personal Map Device to add modifiers to a Map.`

test('reads every search, under the game limit', () => {
  assert.deepStrictEqual(searches.map(({ name }) => name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Juicy', 'Good Tablets', 'Other Tablets'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches, a search that is too long and an empty trash list', () => {
  assert.throws(() => readSearches('# Empty', trash), /No search/)
  assert.throws(() => readSearches(`## 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``, trash), /Long is over 250/)
  assert.throws(() => readSearches(template, []), /trash/)
})

test('each trash piece matches a single waystone mod', () => {
  for (const { mod, piece } of trash) {
    const found = waystones.filter(text => new RegExp(piece, 'i').test(text))
    assert.strictEqual(found.length, 1, piece)
    assert.ok(found[0].split('\n')[0].replace(/\d+/g, '#') === mod, mod)
  }
})

test('an uncorrupted normal or magic waystone goes to alch, even with a trash mod', () => {
  assert.deepStrictEqual(matching(waystone({ rarity: 'Normal', revives: 5 })), ['To Alch'])
  for (const mod of [SAFE[0], ...TRASH]) assert.deepStrictEqual(matching(waystone({ rarity: 'Magic', mod, revives: 4 })), ['To Alch'])
})

test('a rare goes to exalt while a mod slot is open', () => {
  for (const revives of [1, 2, 3]) assert.deepStrictEqual(matching(waystone({ revives, pack: 40 })), ['To Exalt'])
})

test('an uncorrupted 6-mod rare goes to corrupt, even with big bonuses', () => {
  assert.deepStrictEqual(matching(waystone({})), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ item: 90, monster: 90 })), ['To Corrupt'])
})

test('one trash mod is enough to discard', () => {
  for (const mod of TRASH)
    for (const tier of [14, 15, 16])
      for (const end of ['', 'Corrupted']) assert.deepStrictEqual(matching(waystone({ mod, tier, end, pack: 40 })), ['Trash'])
})

test('other mods change nothing', () => {
  for (const mod of SAFE) {
    assert.deepStrictEqual(matching(waystone({ mod })), ['To Corrupt'], mod)
    assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted' })), ['Playable'], mod)
  }
})

test('a safe corrupted waystone is playable whatever its rarity and tier', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of [0, 2, 5])
      for (const tier of [14, 15, 16]) assert.deepStrictEqual(matching(waystone({ rarity, revives, tier, end: 'Corrupted' })), ['Playable'])
})

test('Juicy needs a very big bonus', () => {
  const end = 'Corrupted'
  assert.deepStrictEqual(matching(waystone({ end, pack: 29, item: 49, monster: 49 })), ['Playable'])
  for (const bonus of [{ pack: 30 }, { item: 50 }, { monster: 50 }, { item: 100 }])
    for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), ['Playable', 'Juicy'])
})

test('every tier 15 or 16 waystone matches a single sorting search', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of rarity === 'Rare' ? [0, 1, 2, 3, 4, 5] : [4, 5])
      for (const pack of [0, 30])
        for (const mod of waystones)
          for (const end of ['', 'Corrupted'])
            for (const tier of [15, 16]) {
              const text = waystone({ rarity, tier, revives, pack, mod, end })
              const names = matching(text)
              assert.strictEqual(names.filter(name => name !== 'Juicy').length, 1, text)
              assert.ok(!names.includes('Juicy') || names.includes('Playable'), text)
            }
  assert.deepStrictEqual(matching(waystone({ tier: 14 })), [])
})

test('a tablet with a mod that players pay for is good', () => {
  const good = [
    '12% increased Rarity of Items found in Map',
    'Map has 35% increased number of Rare Monsters',
    'Map has 1 additional random Modifiers',
    'Ritual Favours in Map have 70% increased chance to be Omens',
    'Ritual Altars in Map allow rerolling Favours an additional time',
    'Abyss Pits in Map are twice as likely to have Rewards',
    '60% increased Quantity of Hiveblood found in Map',
    'Delirium Encounters in Map are 30% more likely to spawn Unique Bosses',
    '30% increased Quantity of Waystones dropped by Map Bosses',
    'Expeditions contain 1 Additional Verisium Sentry in Map',
    'Expeditions have +40% Surpassing chance to contain an additional Verisium Remnant'
  ]
  for (const mod of good) assert.deepStrictEqual(matching(tablet(mod)), ['Good Tablets'], mod)
  assert.deepStrictEqual(matching(tablet('Map also counts as a Water Map', { rarity: 'Unique' })), ['Good Tablets'])
})

test('a tablet without such a mod goes to the others, whatever its type', () => {
  const types = {
    Breach: 'Adds an Otherworldy Breach to a Map',
    Expedition: 'Adds a Kalguuran Expedition to a Map',
    Delirium: 'Adds a Mirror of Delirium to a Map',
    Ritual: 'Adds Ritual Altars to a Map',
    Irradiated: 'Adds Irradiated to a Map',
    Overseer: 'Empowers the Map Boss of a Map',
    Abyss: 'Adds Abysses to a Map',
    Temple: 'Adds Vaal Beacons to a Map'
  }
  for (const [type, effect] of Object.entries(types))
    for (const mod of ['', '35% increased Gold found in Map', 'Map contains 1 additional Shrines', 'Map contains 25% increased number of Runic Monster Markers']) assert.deepStrictEqual(matching(tablet(mod, { type, effect })), ['Other Tablets'], type)
})

test('every tablet matches a single tablet search, and no waystone search', () => {
  for (const mod of tablets) assert.strictEqual(matching(tablet(mod)).filter(name => name.endsWith('Tablets')).length, 1, mod)
  for (const mod of tablets) assert.strictEqual(matching(tablet(mod)).length, 1, mod)
})
