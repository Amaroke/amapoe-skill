const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { readSearches, apply, changes } = require('./config.js')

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
      { id: 2, name: 'Nulles', text: 'ancienne recherche', hotkey: 'F8' },
      { id: 3, name: 'Perso', text: 'ma recherche', hotkey: null }
    ] }
  ]
})
const widget = (config, type) => config.widgets.find(w => w.wmType === type)

test('lit les cinq recherches du README, sous la limite du jeu', () => {
  const searches = readSearches(readme)
  assert.deepStrictEqual(searches.map(s => s.name), ['Nulles', 'À alch', 'À booster', 'À corrompre', 'Bonnes'])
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
  assert.deepStrictEqual(entries.map(e => e.name), ['Nulles', 'À alch', 'À booster', 'À corrompre', 'Bonnes', 'Perso'])
  assert.deepStrictEqual(entries.map(e => e.id), [1, 2, 3, 4, 5, 6])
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

const waystone = ({ pack = 20, item = 12, monster = 19, mod = 'Monsters are Evasive', end = '' }) => `Rarity: Rare
Waystone (Tier 15)
Revives Available: 0 (augmented)
Item Rarity: +${item}% (augmented)
Pack Size: +${pack}% (augmented)
Monster Rarity: +${monster}% (augmented)
${mod}
${end}`
const matching = text => readSearches(readme).filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => part.startsWith('!')
  ? !new RegExp(part.slice(1), 'i').test(text)
  : new RegExp(part, 'i').test(text))).map(search => search.name)

test('une waystone à 6 mods sans gros bonus est à corrompre', () => {
  assert.deepStrictEqual(matching(waystone({ pack: 29 })), ['À corrompre'])
})

test('un seul gros bonus suffit pour la garder', () => {
  assert.deepStrictEqual(matching(waystone({ pack: 30 })), ['Bonnes'])
  assert.deepStrictEqual(matching(waystone({ pack: 100 })), ['Bonnes'])
  assert.deepStrictEqual(matching(waystone({ item: 40 })), ['Bonnes'])
  assert.deepStrictEqual(matching(waystone({ monster: 40 })), ['Bonnes'])
})

test('une waystone dangereuse ou déjà corrompue n\'est pas à corrompre', () => {
  assert.deepStrictEqual(matching(waystone({ mod: '-6% maximum Player Resistances' })), ['Nulles'])
  assert.deepStrictEqual(matching(waystone({ end: 'Corrupted' })), [])
})
