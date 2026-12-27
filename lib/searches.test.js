const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { bigBonus, labelOf, pieceFor } = require('./waystones.js')
const { tablets: { mods }, waystones: { juicy, ratings } } = require('../settings.json')
const { tabletPieces } = require('./tablets.js')
const { waystones, tablets } = require('./mods.json')

const template = fs.readFileSync(path.join(__dirname, '..', 'searches.md'), 'utf8')
const TRASH = waystones.filter(mod => /Critical Hit Chance|less Recovery Rate/.test(mod))
const SAFE = waystones.filter(mod => !TRASH.includes(mod))
const values = {
  trash: TRASH.map(pieceFor).join('|'),
  juicy: bigBonus(juicy),
  ...tabletPieces(mods)
}
const searches = readSearches(template, values)
const matching = (text, list = searches) => list.filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => part.startsWith('!')
  ? !new RegExp(part.slice(1), 'i').test(text)
  : new RegExp(part, 'i').test(text))).map(({ name }) => name)

const waystone = ({ rarity = 'Rare', tier = 15, revives = 0, pack = 14, item = 12, monster = 19, effect = 13, drop = 60, mod = SAFE[0], end = '' }) => `Rarity: ${rarity}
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
  assert.deepStrictEqual(searches.map(({ name }) => name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Good', 'Juicy', 'Tablets To Alch', 'Juicy Tablets'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches, a search that is too long and a missing value', () => {
  assert.throws(() => readSearches('# Empty', values), /No search/)
  assert.throws(() => readSearches(`## 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``, values), /Long is over 250/)
  assert.throws(() => readSearches(template, { ...values, trash: '' }), /trash/)
})

test('the searches still fit when every severe mod is discarded', () => {
  const severe = waystones.filter(mod => ratings[labelOf(mod)].danger >= 4 || ['elemental', 'recovery'].includes(ratings[labelOf(mod)].against))
  assert.strictEqual(severe.length, 11)
  assert.doesNotThrow(() => readSearches(template, { ...values, trash: severe.map(pieceFor).join('|') }))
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
    assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted' })), ['Good'], mod)
  }
})

test('a safe corrupted waystone is good whatever its rarity and tier', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of [0, 2, 5])
      for (const tier of [14, 15, 16]) assert.deepStrictEqual(matching(waystone({ rarity, revives, tier, end: 'Corrupted' })), ['Good'])
})

test('Juicy needs a very big bonus', () => {
  const end = 'Corrupted'
  assert.deepStrictEqual(matching(waystone({ end, pack: 29, item: 49, monster: 49, effect: 39, drop: 109 })), ['Good'])
  for (const bonus of [{ pack: 30 }, { item: 50 }, { monster: 50 }, { item: 100 }, { effect: 40 }, { drop: 110 }, { drop: 155 }])
    for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), ['Juicy'])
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
              assert.strictEqual(names.length, 1, text)
            }
  assert.deepStrictEqual(matching(waystone({ tier: 14 })), [])
})

const GENERAL = ['12% increased Rarity of Items found in Map', '40% increased Quantity of Waystones found in Map', 'Map has 35% increased number of Rare Monsters', 'Monsters have 15% increased Effectiveness', 'Map has 1 additional random Modifiers', '18% increased Experience gain in Map']
const MECHANIC = {
  Ritual: ['Ritual Favours in Map have 70% increased chance to be Omens', 'Ritual Altars in Map allow rerolling Favours an additional time', 'Monsters Sacrificed at Ritual Altars in Map grant 30% increased Tribute'],
  Abyss: ['Abyss Pits in Map are twice as likely to have Rewards', 'Abyssal Monsters in Map have increased Difficulty and Reward for each closed Pit', '30% increased chance for Desecrated Currency from Abysses in Map'],
  Breach: ['60% increased Quantity of Hiveblood found in Map'],
  Delirium: ['Delirium Encounters in Map are 30% more likely to spawn Unique Bosses', '30% increased Stack size of Simulacrum Splinters found in Map', 'Delirium Fog in Map applies 30% increased Deliriousness to Players'],
  Overseer: ['30% increased Quantity of Waystones dropped by Map Bosses'],
  Expedition: ['Expeditions contain 1 Additional Verisium Sentry in Map', 'Expeditions have +40% Surpassing chance to contain an additional Verisium Remnant', 'Expeditions contain 1 Additional Bosses encased in ice in Map', '25% increased Quantity of Expedition Logbooks dropped by Runic Monsters in Map']
}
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

test('a rare tablet with a good general mod and a good mechanic mod is juicy', () => {
  for (const general of GENERAL)
    for (const [type, mods] of Object.entries(MECHANIC))
      for (const mechanic of mods)
        for (const end of ['', 'Corrupted'])
          assert.deepStrictEqual(matching(tablet(`${general}\n${mechanic}`, { type, effect: EFFECTS[type], end })), ['Juicy Tablets'], `${general}, ${mechanic}`)
})

test('a single mod is never enough, whatever the type', () => {
  for (const mod of ['', ...tablets])
    for (const [type, effect] of Object.entries(EFFECTS)) assert.deepStrictEqual(matching(tablet(mod, { type, effect })), [], `${type} ${mod}`)
})

test('a unique tablet is always juicy', () => {
  assert.deepStrictEqual(matching(tablet('Map also counts as a Water Map', { rarity: 'Unique\nThe Grand Project', type: 'Irradiated', end: '' })), ['Juicy Tablets'])
})

test('an uncorrupted normal or magic tablet goes to alch, whatever its mods', () => {
  for (const rarity of ['Normal', 'Magic'])
    for (const mod of ['', ...tablets]) assert.deepStrictEqual(matching(tablet(mod, { rarity, end: '' })), ['Tablets To Alch'], mod)
})
