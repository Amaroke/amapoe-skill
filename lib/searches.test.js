const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches } = require('./searches.js')
const { juicyPieces, labelOf, pairClauses, pieceFor } = require('./waystones.js')
const { tablets: settings, waystones: { juicy, ratings } } = require('../settings.json')
const { tabletPieces } = require('./tablets.js')
const { waystones, tablets } = require('./mods.json')

const template = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
const TRASH = waystones.filter(mod => /Critical Hit Chance|less Recovery Rate/.test(mod))
const RISKY = waystones.filter(mod => /Monster Damage\n|Cast and Movement|maximum Player/.test(mod))
const SAFE = waystones.filter(mod => !TRASH.includes(mod))
const values = {
  trash: TRASH.map(pieceFor).join('|'),
  pair: pairClauses(RISKY.map(text => ({ mod: labelOf(text), piece: pieceFor(text) }))),
  ...juicyPieces(juicy),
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
  assert.deepStrictEqual(searches.map(({ name }) => name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Juicy', 'Tablets To Alch', 'Juicy Tablets'])
  for (const { text } of searches) assert.ok(text.length <= 250 && !text.includes('{'), text)
})

test('rejects a text without searches, a search that is too long and a missing value', () => {
  assert.throws(() => readSearches('# Empty', values), /No search/)
  assert.throws(() => readSearches(`### 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``, values), /Long is over 250/)
  assert.throws(() => readSearches(template, { ...values, juicyTablet: '' }), /Nothing to search in Juicy Tablets/)
  assert.throws(() => readSearches(template, { ...values, trash: undefined }), /trash/)
})

test('the searches still fit when every severe mod is discarded', () => {
  const severe = waystones.filter(mod => ratings[labelOf(mod)].danger >= 4 || ['elemental', 'chaos', 'recovery'].includes(ratings[labelOf(mod)].against))
  assert.strictEqual(severe.length, 11)
  const list = readSearches(template, { ...values, trash: severe.map(pieceFor).join('|') })
  assert.deepStrictEqual(matching(waystone({ mod: severe[0], pack: 30, end: 'Corrupted' }), list), ['Trash', 'Juicy'])
})

test('without a mod to discard alone, only pairs and tier 14 are trash', () => {
  const list = readSearches(template, { ...values, trash: '' })
  assert.deepStrictEqual(matching(waystone({ mod: TRASH[0] }), list), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ mod: TRASH[0], pack: 30, end: 'Corrupted' }), list), ['Juicy'])
  assert.deepStrictEqual(matching(waystone({ tier: 14, end: 'Corrupted' }), list), ['Trash'])
  assert.ok(matching(waystone({ mod: RISKY.join('\n') }), list).includes('Trash'))
})

test('two risky mods are trash, one is not', () => {
  for (const [i, mod] of RISKY.entries()) {
    assert.deepStrictEqual(matching(waystone({ mod })), ['To Corrupt'], mod)
    for (const other of RISKY.slice(i + 1)) assert.deepStrictEqual(matching(waystone({ mod: `${mod}\n${other}` })), ['To Corrupt', 'Trash'])
  }
})

test('says which pairs do not fit in the search', () => {
  const risky = waystones.filter(mod => ratings[labelOf(mod)].danger === 4 || /Recovery Rate of Life/.test(mod)).map(text => ({ mod: labelOf(text), piece: pieceFor(text) }))
  const trash = readSearches(template, { ...values, trash: 'penetrates', pair: pairClauses(risky) }).find(({ name }) => name === 'Trash')
  assert.strictEqual(risky.length, 5)
  assert.ok(trash.missed.length > 0 && trash.missed.length <= 2)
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
    assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted' })), [], mod)
  }
})

test('a waystone that a Vaal Orb lowered to tier 14 is trash', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const bonus of [{}, { pack: 30 }, { item: 90 }]) assert.deepStrictEqual(matching(waystone({ rarity, tier: 14, end: 'Corrupted', ...bonus })), ['Trash'])
})

test('one big bonus or two good ones make a waystone Juicy', () => {
  const end = 'Corrupted'
  const levels = [
    [[], [{ pack: 29, item: 39, monster: 39, effect: 39 }, { pack: 19, item: 49, monster: 49, effect: 29 }, { drop: 155 }]],
    [['Juicy'], [{ pack: 30 }, { item: 50 }, { item: 100 }, { monster: 59 }, { effect: 40 }, { item: 40, pack: 20 }, { monster: 40, effect: 30 }]]
  ]
  for (const [expected, bonuses] of levels)
    for (const bonus of bonuses)
      for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), expected, JSON.stringify(bonus))
})

test('every uncorrupted tier 15 or 16 waystone with one mod matches a single sorting search', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of rarity === 'Rare' ? [0, 1, 2, 3, 4, 5] : [4, 5])
      for (const pack of [0, 30, 40])
        for (const mod of waystones)
          for (const tier of [15, 16]) assert.strictEqual(matching(waystone({ rarity, tier, revives, pack, mod })).length, 1)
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
  const juicy = tablets.filter(mod => matching(tablet(mod)).length)
  assert.deepStrictEqual(juicy, ['12% increased Rarity of Items found in Map', 'Monsters have 15% increased Effectiveness', 'Map has 20% increased Monster Rarity', 'Map has 35% increased number of Rare Monsters', 'Map has 40% increased Magic Monsters', '7% increased Pack Size in Map'])
})

test('a unique tablet matches no search', () => {
  assert.deepStrictEqual(matching(tablet('Map also counts as a Water Map', { rarity: 'Unique\nThe Grand Project', type: 'Irradiated', end: '' })), [])
})

test('an uncorrupted normal or magic tablet goes to alch, whatever its mods', () => {
  for (const rarity of ['Normal', 'Magic'])
    for (const mod of ['', ...tablets]) assert.deepStrictEqual(matching(tablet(mod, { rarity, end: '' })), ['Tablets To Alch'], mod)
})
