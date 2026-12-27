const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches, withDangers, apply, changes, explain, close } = require('./config.js')
const { MODS, currentMods, updateReadme } = require('./danger.js')

const readme = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'README.md'), 'utf8')
const settings = withDangers(require('./reglages.json'), readme)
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
      { ref: 'Players have #% less Recovery Rate of Life and Energy Shield', negate: true, decision: 'd--' },
      { ref: 'Players and their Minions deal no damage for 3 out of every 10 seconds', decision: 'd--' },
      { ref: 'Monsters are Evasive', decision: 'w--' }
    ] } },
    { wmType: 'stash-prices', enabled: false, tabName: 'autre' },
    { wmType: 'price-check', expeditionPrices: false, suggestedPrice: false },
    { wmType: 'stash-search', wmTitle: 'Map rolling', entries: [
      { id: 1, name: '', text: '"Burning Ground"', hotkey: null },
      { id: 2, name: 'To Alch', text: 'ancienne recherche', hotkey: 'F8' },
      { id: 3, name: 'To Sort', text: '"er 1[56]\\)" "y: [nm]" "corr" "!imum p|less r|of every"', hotkey: null },
      { id: 4, name: 'Chill XP', text: '"er 1[56]\\)" "le: 0|corr" "k size: \\+(1[5-9]|[2-9].)%|eness: \\+([3-9].|1..)%" "!imum p|less r|of every|critical d|er damage|ent speed"', hotkey: null },
      { id: 5, name: 'Perso', text: 'ma recherche', hotkey: null }
    ] }
  ]
})
const widget = (config, type) => config.widgets.find(w => w.wmType === type)

test('lit les six recherches du README, sous la limite du jeu', () => {
  const searches = readSearches(readme)
  assert.deepStrictEqual(searches.map(s => s.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Juicy'])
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

test('marque les mods jetés, retire les marques des autres et garde celles du joueur', () => {
  const marksFor = names => {
    const text = updateReadme(readme, MODS, MODS.filter(({ nom }) => names.includes(nom)))
    return widget(apply(base(), withDangers(require('./reglages.json'), text), readSearches(text)), 'item-check').maps.selectedStats
  }
  assert.deepStrictEqual(marksFor(['baisse des résistances maximales', 'pénétration des résistances élémentaires']), [
    { ref: '#% maximum Player Resistances', decision: 'd-g' },
    { ref: 'Monsters are Evasive', decision: 'w--' },
    { ref: 'Monster Damage Penetrates #% Elemental Resistances', decision: 'd--' }
  ])
  const config = base()
  widget(config, 'item-check').maps.selectedStats.push({ ref: 'Monster Damage Penetrates #% Elemental Resistances', decision: 'd--' }, { ref: '#% increased Monster Damage', decision: 'd-g' })
  const text = updateReadme(readme, MODS, MODS.filter(({ nom }) => nom === 'critique des monstres'))
  assert.deepStrictEqual(widget(apply(config, withDangers(require('./reglages.json'), text), readSearches(text)), 'item-check').maps.selectedStats, [
    { ref: '#% maximum Player Resistances', decision: 'w-g' },
    { ref: 'Monsters are Evasive', decision: 'w--' },
    { ref: '#% increased Monster Damage', decision: '--g' },
    { ref: 'Monsters have #% increased Critical Hit Chance', decision: 'd--' }
  ])
})

test('met à jour une recherche par son nom, garde son raccourci et les recherches du joueur', () => {
  const { entries } = widget(apply(base(), settings, readSearches(readme)), 'stash-search')
  assert.deepStrictEqual(entries.map(e => e.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Juicy', 'Perso'])
  assert.deepStrictEqual(entries.map(e => e.id), [1, 2, 3, 4, 5, 6, 7])
  assert.strictEqual(entries[0].hotkey, 'F8')
  assert.notStrictEqual(entries[0].text, 'ancienne recherche')
})

test('une deuxième application ne change rien', () => {
  const once = apply(base(), settings, readSearches(readme))
  assert.deepStrictEqual(changes(once, apply(once, settings, readSearches(readme))), [])
  assert.ok(changes(base(), once).includes('leagueId'))
})

test('explique les changements de Kalandra avec les valeurs avant et après', () => {
  const before = apply(base(), settings, readSearches(readme))
  const after = structuredClone(before)
  widget(after, 'stash-search').entries[3].text = 'nouvelle'
  widget(after, 'stash-search').entries.pop()
  widget(after, 'stash-prices').tabName = 'onglet'
  widget(after, 'item-check').maps.selectedStats = [{ ref: 'Nouveau mod', decision: 'd--' }]
  after.leagueId = 'Standard'
  const old = widget(before, 'stash-search').entries
  assert.deepStrictEqual(explain(before, after), [
    `recherche Trash : ${old[3].text} vers nouvelle`,
    'recherche Perso : retirée',
    'marque Nouveau mod : ajoutée, d--',
    ...widget(before, 'item-check').maps.selectedStats.map(({ ref }) => `marque ${ref} : retirée`),
    'leagueId : "Conquerors of Wraeclast" vers "Standard"',
    'stash-prices.tabName : "kalandra" vers "onglet"'
  ])
  assert.deepStrictEqual(explain(before, before), [])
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
const chosen = currentMods(readme, MODS)
const DANGERS = chosen.map(({ exemple }) => exemple)
const HARMLESS = [
  'Players have 30% less Recovery Rate of Life and Energy Shield',
  'Players and their Minions deal no damage for 3 out of every 10 seconds',
  '+30% Monster Elemental Resistances',
  ...MODS.filter(mod => !chosen.includes(mod)).map(({ exemple }) => exemple)
]

test('les recherches restent sous la limite du jeu avec tous les mods', () => {
  for (const { text } of readSearches(updateReadme(readme, MODS, MODS))) assert.ok(text.length <= 250, text)
})

test('une normale ou une magique non corrompue est à alch', () => {
  assert.deepStrictEqual(matching(waystone({ rarity: 'Normal', revives: 5 })), ['To Alch'])
  assert.deepStrictEqual(matching(waystone({ rarity: 'Magic', revives: 4 })), ['To Alch'])
})

test('une normale ou une magique non corrompue est à alch même avec un mod dangereux', () => {
  for (const mod of DANGERS) {
    for (const rarity of ['Normal', 'Magic']) {
      assert.deepStrictEqual(matching(waystone({ rarity, mod, revives: 4 })), ['To Alch'])
      assert.deepStrictEqual(matching(waystone({ rarity, mod, revives: 4, end: 'Corrupted' })), ['Trash'])
    }
    assert.deepStrictEqual(matching(waystone({ mod, revives: 2 })), ['Trash'])
  }
})

test('une rare est à exalt tant qu\'une place de mod reste', () => {
  for (const revives of [1, 2, 3]) assert.deepStrictEqual(matching(waystone({ revives, pack: 40 })), ['To Exalt'])
})

test('une rare à 6 mods non corrompue est à corrompre, même avec de gros bonus', () => {
  assert.deepStrictEqual(matching(waystone({})), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ item: 90, monster: 90 })), ['To Corrupt'])
})

test('un mod dangereux suffit pour jeter', () => {
  for (const mod of DANGERS)
    for (const tier of [14, 15, 16])
      for (const end of ['', 'Corrupted']) assert.deepStrictEqual(matching(waystone({ mod, tier, end, pack: 40 })), ['Trash'])
})

test('les autres mods ne changent rien', () => {
  for (const mod of HARMLESS) {
    assert.deepStrictEqual(matching(waystone({ mod })), ['To Corrupt'], mod)
    assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted' })), ['Playable'], mod)
  }
})

test('une corrompue sans danger est jouable, quels que soient sa rareté et son tier', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of [0, 2, 5])
      for (const tier of [14, 15, 16]) assert.deepStrictEqual(matching(waystone({ rarity, revives, tier, end: 'Corrupted' })), ['Playable'])
})

test('Juicy demande un très gros bonus', () => {
  const end = 'Corrupted'
  assert.deepStrictEqual(matching(waystone({ end, pack: 29, item: 49, monster: 49 })), ['Playable'])
  for (const bonus of [{ pack: 30 }, { item: 50 }, { monster: 50 }, { item: 100 }])
    for (const tier of [15, 16]) assert.deepStrictEqual(matching(waystone({ ...bonus, tier, end })), ['Playable', 'Juicy'])
})

test('chaque waystone de tier 15 ou 16 sort dans une seule recherche de tri', () => {
  for (const rarity of ['Normal', 'Magic', 'Rare'])
    for (const revives of rarity === 'Rare' ? [0, 1, 2, 3, 4, 5] : [4, 5])
      for (const pack of [0, 30])
        for (const mod of [...HARMLESS, ...DANGERS])
          for (const end of ['', 'Corrupted'])
            for (const tier of [15, 16]) {
              const text = waystone({ rarity, tier, revives, pack, mod, end })
              const names = matching(text)
              assert.strictEqual(names.filter(name => name !== 'Juicy').length, 1, text)
              assert.ok(!names.includes('Juicy') || names.includes('Playable'), text)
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
