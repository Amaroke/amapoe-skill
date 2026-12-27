const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches, apply, changes, close } = require('./config.js')

const settings = require('./reglages.json')
const readme = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'README.md'), 'utf8')
const base = () => ({
  configVersion: 64,
  accountName: '',
  leagueId: 'Standard',
  language: 'en',
  readClientLog: false,
  priceOverlay: false,
  ritualPrices: false,
  screenReading: { key: null, showButton: true },
  widgets: [
    { wmType: 'experience-tracker', wmFlags: ['menu::skip'] },
    { wmType: 'item-check', hotkey: null, maps: { profile: 1, selectedStats: [
      { ref: 'Area contains two Unique Bosses', decision: 'g--' },
      { ref: '#% maximum Player Resistances', decision: 'w-g' },
      { ref: 'Monsters are Evasive', decision: 'w--' }
    ] } },
    { wmType: 'stash-prices', enabled: false, tabName: 'autre' },
    { wmType: 'price-check', expeditionPrices: false, suggestedPrice: false },
    { wmType: 'stash-search', wmTitle: 'Map rolling', entries: [
      { id: 1, name: '', text: '"Burning Ground"', hotkey: null },
      { id: 2, name: 'To Alch', text: 'ancienne recherche', hotkey: 'F8' },
      { id: 3, name: 'To Sort', text: '"er 1[56]\\)" "y: [nm]" "corr" "!imum p|less r|of every"', hotkey: null },
      { id: 4, name: 'Perso', text: 'ma recherche', hotkey: null }
    ] }
  ]
})
const widget = (config, type) => config.widgets.find(w => w.wmType === type)

test('lit les sept recherches du README, sous la limite du jeu', () => {
  const searches = readSearches(readme)
  assert.deepStrictEqual(searches.map(s => s.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Chill XP', 'Juicy'])
  for (const { text } of searches) assert.ok(text.length <= 250)
})

test('refuse un README sans recherche', () => {
  assert.throws(() => readSearches('# Vide'), /Aucune recherche/)
})

test('applique les réglages sans modifier la config reçue', () => {
  const before = base()
  const after = apply(before, settings, readSearches(readme))
  assert.deepStrictEqual(before, base())
  assert.strictEqual(after.accountName, 'Account#1234')
  assert.strictEqual(after.leagueId, 'Conquerors of Wraeclast')
  assert.strictEqual(after.readClientLog, true)
  assert.strictEqual(after.screenReading.key, 'F6')
  assert.strictEqual(after.screenReading.showButton, true)
  assert.strictEqual(widget(after, 'item-check').hotkey, 'F7')
  assert.strictEqual(widget(after, 'stash-prices').tabName, 'kalandra')
  assert.deepStrictEqual(widget(after, 'experience-tracker').wmFlags, [])
})

test('garde les marques du joueur et celles des autres profils', () => {
  const marks = widget(apply(base(), settings, readSearches(readme)), 'item-check').maps.selectedStats
  assert.ok(marks.some(m => m.ref === 'Monsters are Evasive' && m.decision === 'w--'))
  assert.ok(marks.some(m => m.ref === '#% maximum Player Resistances' && m.decision === 'd-g'))
  assert.ok(!marks.some(m => m.ref === 'Area contains two Unique Bosses'))
})

test('met à jour une recherche par son nom, garde son raccourci et les recherches du joueur', () => {
  const { entries } = widget(apply(base(), settings, readSearches(readme)), 'stash-search')
  assert.deepStrictEqual(entries.map(e => e.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Chill XP', 'Juicy', 'Perso'])
  assert.deepStrictEqual(entries.map(e => e.id), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.strictEqual(entries[0].hotkey, 'F8')
  assert.notStrictEqual(entries[0].text, 'ancienne recherche')
})

test('une deuxième application ne change rien', () => {
  const once = apply(base(), settings, readSearches(readme))
  assert.deepStrictEqual(changes(once, apply(once, settings, readSearches(readme))), [])
  assert.ok(changes(base(), once).includes('leagueId'))
})

test('refuse une config sans le widget attendu', () => {
  const config = base()
  config.widgets.pop()
  assert.throws(() => apply(config, settings, readSearches(readme)), /Widget absent/)
})

const waystone = ({ rarity = 'Rare', tier = 15, revives = 0, pack = 14, item = 12, monster = 19, effect = 13, mod = 'Monsters are Evasive', end = '' }) => `Rarity: ${rarity}
Waystone (Tier ${tier})
Revives Available: ${revives} (augmented)
Item Rarity: +${item}% (augmented)
Pack Size: +${pack}% (augmented)
Monster Rarity: +${monster}% (augmented)
Monster Effectiveness: +${effect}% (augmented)
${mod}
${end}`
const matching = text => readSearches(readme).filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => part.startsWith('!')
  ? !new RegExp(part.slice(1), 'i').test(text)
  : new RegExp(part, 'i').test(text))).map(search => search.name)
const DANGERS = [
  '-6% maximum Player Resistances',
  'Players have 30% less Recovery Rate of Life and Energy Shield',
  'Players and their Minions deal no damage for 3 out of every 10 seconds'
]

test('une normale ou une magique non corrompue est à alch', () => {
  assert.deepStrictEqual(matching(waystone({ rarity: 'Normal', revives: 5 })), ['To Alch'])
  assert.deepStrictEqual(matching(waystone({ rarity: 'Magic', revives: 4 })), ['To Alch'])
})

test('une rare est à exalt tant qu\'une place de mod reste', () => {
  for (const revives of [1, 2, 3]) assert.deepStrictEqual(matching(waystone({ revives, pack: 40 })), ['To Exalt'])
})

test('une tier 15 à 6 mods non corrompue est à corrompre', () => {
  assert.deepStrictEqual(matching(waystone({})), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ item: 90, monster: 90 })), ['To Corrupt'])
})

test('un mod dangereux suffit pour jeter', () => {
  for (const mod of DANGERS)
    for (const tier of [15, 16])
      for (const end of ['', 'Corrupted']) assert.deepStrictEqual(matching(waystone({ mod, tier, end, pack: 40 })), ['Trash'])
})

test('une corrompue sans danger est jouable, et juicy en tier 16', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of [0, 2, 5]) {
      for (const tier of [14, 15]) assert.deepStrictEqual(matching(waystone({ rarity, revives, tier, end: 'Corrupted' })), ['Playable'])
      assert.deepStrictEqual(matching(waystone({ rarity, revives, tier: 16, end: 'Corrupted' })), ['Juicy'])
    }
})

test('Chill XP demande de la Pack Size ou de la Monster Effectiveness', () => {
  assert.ok(!matching(waystone({ pack: 14, effect: 29 })).includes('Chill XP'))
  for (const bonus of [{ pack: 15 }, { pack: 20 }, { effect: 30 }, { effect: 45 }])
    for (const [end, tier] of [['', 15], ['Corrupted', 15], ['Corrupted', 16]]) assert.ok(matching(waystone({ ...bonus, end, tier })).includes('Chill XP'))
})

test('Chill XP refuse les mods qui tapent fort et garde les autres', () => {
  const hard = [
    'Monsters have 200% increased Critical Hit Chance\nMonsters have +25% Critical Damage Bonus',
    '20% increased Monster Damage',
    'Monster Damage Penetrates 12% Elemental Resistances',
    'Monsters have 12% increased Attack, Cast and Movement Speed'
  ]
  const soft = [
    'Monsters take 20% reduced Extra Damage from Critical Hits',
    'Monsters deal 20% of Damage as Extra Fire',
    'Monsters Break Armour equal to 30% of Physical Damage dealt',
    '20% more Monster Life'
  ]
  for (const mod of hard) assert.ok(!matching(waystone({ mod, pack: 20 })).includes('Chill XP'), mod)
  for (const mod of soft) assert.ok(matching(waystone({ mod, pack: 20 })).includes('Chill XP'), mod)
})

test('chaque waystone de tier 15 ou 16 sort dans une seule recherche de tri', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of rarity === 'Rare' ? [0, 1, 2, 3, 4, 5] : [4, 5])
      for (const pack of [0, 30])
        for (const mod of ['Monsters are Evasive', ...DANGERS])
          for (const end of ['', 'Corrupted'])
            for (const tier of [15, 16]) {
              const text = waystone({ rarity, tier, revives, pack, mod, end })
              const names = matching(text)
              assert.strictEqual(names.filter(name => name !== 'Chill XP').length, 1, text)
              if (names.includes('Chill XP')) assert.ok(names.some(name => ['To Corrupt', 'Playable', 'Juicy'].includes(name)), text)
            }
  assert.deepStrictEqual(matching(waystone({ tier: 14 })), [])
})

const fakeApp = closesWhen => {
  const calls = []
  let open = true
  return {
    calls,
    running: () => open,
    kill: force => {
      calls.push(force)
      if (closesWhen(force)) open = false
    },
    sleep: async () => {}
  }
}

test('ne ferme rien si Kalandra est déjà fermé', async () => {
  const app = fakeApp(() => true)
  await close({ ...app, running: () => false })
  assert.deepStrictEqual(app.calls, [])
})

test('ferme Kalandra normalement, sans forcer', async () => {
  const app = fakeApp(() => true)
  await close(app)
  assert.deepStrictEqual(app.calls, [false])
})

test('force la fermeture si Kalandra ne répond pas', async () => {
  const app = fakeApp(force => force)
  await close(app)
  assert.deepStrictEqual(app.calls, [false, true])
})

test('refuse de continuer si Kalandra reste ouvert', async () => {
  await assert.rejects(close(fakeApp(() => false)), /tourne encore/)
})
