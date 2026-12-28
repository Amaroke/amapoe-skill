const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { bigBonus, labelOf, pieceFor } = require('./waystones.js')
const { tablets: settings, waystones: { juicy, juicyPlus, ratings } } = require('../settings.json')
const { tabletPieces } = require('./tablets.js')
const { waystones, tablets } = require('./mods.json')

const template = fs.readFileSync(path.join(__dirname, '..', 'searches.md'), 'utf8')
const TRASH = waystones.filter(mod => /Critical Hit Chance|less Recovery Rate/.test(mod))
const SAFE = waystones.filter(mod => !TRASH.includes(mod))
const values = {
  trash: TRASH.map(pieceFor).join('|'),
  juicy: bigBonus(juicy),
  juicyPlus: bigBonus(juicyPlus),
  ...tabletPieces(settings)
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
  assert.deepStrictEqual(searches.map(({ name }) => name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Good', 'Juicy', 'Juicy +', 'Tablets To Alch', 'Good Tablets', 'Juicy Tablets', 'Juicy + Tablets'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches, a search that is too long and a missing value', () => {
  assert.throws(() => readSearches('# Empty', values), /No search/)
  assert.throws(() => readSearches(`## 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``, values), /Long is over 250/)
  assert.throws(() => readSearches(template, { ...values, trash: '' }), /trash/)
})

test('the searches still fit when every severe mod is discarded', () => {
  const severe = waystones.filter(mod => ratings[labelOf(mod)].danger >= 4 || ['elemental', 'chaos', 'recovery'].includes(ratings[labelOf(mod)].against))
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

test('a safe corrupted waystone is good whatever its rarity', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of [0, 2, 5])
      for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ rarity, revives, tier, end: 'Corrupted' })), ['Good'])
})

test('a waystone that a Vaal Orb lowered to tier 14 is trash', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const bonus of [{}, { pack: 30 }, { item: 90 }]) assert.deepStrictEqual(matching(waystone({ rarity, tier: 14, end: 'Corrupted', ...bonus })), ['Trash'])
})

test('one big bonus makes a waystone Juicy, a very big one Juicy +', () => {
  const end = 'Corrupted'
  const levels = [
    ['Good', [{ pack: 29, item: 49, monster: 49, effect: 39, drop: 109 }]],
    ['Juicy', [{ pack: 30 }, { pack: 39 }, { item: 50 }, { monster: 59 }, { effect: 40 }, { effect: 49 }, { drop: 110 }, { drop: 119 }]],
    ['Juicy +', [{ pack: 40 }, { item: 60 }, { item: 100 }, { monster: 60 }, { effect: 50 }, { drop: 120 }, { drop: 155 }, { pack: 30, item: 60 }]]
  ]
  for (const [name, bonuses] of levels)
    for (const bonus of bonuses)
      for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), [name], JSON.stringify(bonus))
})

test('Juicy also shows the Juicy + waystones when too many mods are discarded', () => {
  const severe = waystones.filter(mod => ratings[labelOf(mod)].danger >= 4 || ['elemental', 'chaos', 'recovery'].includes(ratings[labelOf(mod)].against))
  const list = readSearches(template, { ...values, trash: severe.map(pieceFor).join('|') })
  const mod = waystones.find(text => !severe.includes(text))
  assert.deepStrictEqual(matching(waystone({ item: 60, mod, end: 'Corrupted' }), list), ['Juicy', 'Juicy +'])
  assert.deepStrictEqual(matching(waystone({ item: 50, mod, end: 'Corrupted' }), list), ['Juicy'])
})

test('every tier 15 or 16 waystone matches a single sorting search', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of rarity === 'Rare' ? [0, 1, 2, 3, 4, 5] : [4, 5])
      for (const pack of [0, 30, 40])
        for (const mod of waystones)
          for (const end of ['', 'Corrupted'])
            for (const tier of [15, 16]) {
              const text = waystone({ rarity, tier, revives, pack, mod, end })
              const names = matching(text)
              assert.strictEqual(names.length, 1, text)
            }
})

const BEST = ['Map has 35% increased number of Rare Monsters', 'Monsters have 15% increased Effectiveness', 'Map has 1 additional random Modifiers', 'Ritual Favours in Map have 70% increased chance to be Omens', '30% increased chance for Desecrated Currency from Abysses in Map', '60% increased Quantity of Hiveblood found in Map', '30% increased Stack size of Simulacrum Splinters found in Map', 'Expeditions contain 1 Additional Verisium Sentry in Map', 'Expeditions have +40% Surpassing chance to contain an additional Verisium Remnant']
const GOOD = ['12% increased Rarity of Items found in Map', '40% increased Quantity of Waystones found in Map', '60% increased Quantity of Wombgifts found in Map', '18% increased Experience gain in Map', 'Ritual Altars in Map allow rerolling Favours an additional time', 'Monsters Sacrificed at Ritual Altars in Map grant 30% increased Tribute', 'Abyss Pits in Map are twice as likely to have Rewards', 'Abyssal Monsters in Map have increased Difficulty and Reward for each closed Pit', 'Delirium Encounters in Map are 30% more likely to spawn Unique Bosses', 'Delirium Fog in Map applies 30% increased Deliriousness to Players', '30% increased Quantity of Waystones dropped by Map Bosses', 'Expeditions contain 1 Additional Bosses encased in ice in Map', '25% increased Quantity of Expedition Logbooks dropped by Runic Monsters in Map']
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

test('the best mod of a rare tablet gives its level, whatever the type', () => {
  for (const [type, effect] of Object.entries(EFFECTS))
    for (const end of ['', 'Corrupted']) {
      const level = mods => matching(tablet(mods, { type, effect, end }))
      assert.deepStrictEqual(level(PLAIN), ['Good Tablets'], type)
      for (const mod of GOOD) assert.deepStrictEqual(level(`${PLAIN}\n${mod}`), ['Juicy Tablets'], `${type} ${mod}`)
      for (const mod of BEST) assert.deepStrictEqual(level(`${GOOD[0]}\n${mod}`), ['Juicy + Tablets'], `${type} ${mod}`)
    }
})

test('every rare tablet has a single level', () => {
  for (const mod of ['', ...tablets]) assert.strictEqual(matching(tablet(mod)).length, 1, mod)
})

test('a unique tablet matches no search', () => {
  assert.deepStrictEqual(matching(tablet('Map also counts as a Water Map', { rarity: 'Unique\nThe Grand Project', type: 'Irradiated', end: '' })), [])
})

test('an uncorrupted normal or magic tablet goes to alch, whatever its mods', () => {
  for (const rarity of ['Normal', 'Magic'])
    for (const mod of ['', ...tablets]) assert.deepStrictEqual(matching(tablet(mod, { rarity, end: '' })), ['Tablets To Alch'], mod)
})
