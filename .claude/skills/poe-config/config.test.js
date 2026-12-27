const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { merge, withDangers, apply, changes, explain, close, planId, applyPlan, planSearches, planKalandra } = require('./config.js')
const { MODS, findMods } = require('./danger.js')
const { render, readSearches } = require('./searches.js')

const template = fs.readFileSync(path.join(__dirname, 'searches.md'), 'utf8')
const example = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'settings.local.example.json'), 'utf8'))
const merged = merge(require('./settings.json'), example)
const chosen = findMods(['monster damage', 'monster crits'])
const filled = render(template, chosen)
const settings = withDangers(merged, chosen)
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
      { ref: '#% maximum Player Resistances', decision: 'w-g' },
      { ref: 'Monsters are Evasive', decision: 'w--' }
    ] } },
    { wmType: 'stash-prices', enabled: false, tabName: 'other' },
    { wmType: 'price-check', expeditionPrices: false, suggestedPrice: false },
    { wmType: 'stash-search', wmTitle: 'Map rolling', entries: [
      { id: 1, name: 'To Alch', text: 'old search', hotkey: 'F8' },
      { id: 2, name: 'Mine', text: 'my search', hotkey: null }
    ] }
  ]
})
const widget = (config, type) => config.widgets.find(w => w.wmType === type)

test('reads the six searches, under the game limit', () => {
  const searches = readSearches(filled)
  assert.deepStrictEqual(searches.map(s => s.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Juicy'])
  for (const { text } of searches) assert.ok(text.length <= 250)
})

test('rejects a text without searches', () => {
  assert.throws(() => readSearches('# Empty'), /No search/)
})

test('applies the settings without changing the given config', () => {
  const before = base()
  const after = apply(before, settings, readSearches(filled))
  assert.deepStrictEqual(before, base())
  assert.strictEqual(after.accountName, 'Account#1234')
  assert.strictEqual(after.leagueId, 'My League')
  assert.strictEqual(after.readClientLog, true)
  assert.strictEqual(after.screenReading.key, 'F6')
  assert.strictEqual(after.screenReading.showButton, true)
  assert.strictEqual(widget(after, 'item-check').hotkey, 'F7')
  assert.strictEqual(widget(after, 'stash-prices').tabName, 'kalandra')
  assert.deepStrictEqual(widget(after, 'experience-tracker').wmFlags, [])
})

test('marks discarded mods, unmarks the others and keeps the player marks', () => {
  const mark = (config, names) => widget(apply(config, withDangers(merged, findMods(names)), readSearches(filled)), 'item-check').maps.selectedStats
  const marksFor = names => mark(base(), names)
  assert.deepStrictEqual(marksFor(['lower maximum resistances', 'elemental penetration']), [
    { ref: '#% maximum Player Resistances', decision: 'd-g' },
    { ref: 'Monsters are Evasive', decision: 'w--' },
    { ref: 'Monster Damage Penetrates #% Elemental Resistances', decision: 'd--' }
  ])
  const config = base()
  widget(config, 'item-check').maps.selectedStats.push({ ref: 'Monster Damage Penetrates #% Elemental Resistances', decision: 'd--' }, { ref: '#% increased Monster Damage', decision: 'd-g' })
  assert.deepStrictEqual(mark(config, ['monster crits']), [
    { ref: '#% maximum Player Resistances', decision: 'w-g' },
    { ref: 'Monsters are Evasive', decision: 'w--' },
    { ref: '#% increased Monster Damage', decision: '--g' },
    { ref: 'Monsters have #% increased Critical Hit Chance', decision: 'd--' }
  ])
})

test('updates a search by name, keeps its hotkey and the player searches', () => {
  const { entries } = widget(apply(base(), settings, readSearches(filled)), 'stash-search')
  assert.deepStrictEqual(entries.map(e => e.name), ['To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Playable', 'Juicy', 'Mine'])
  assert.deepStrictEqual(entries.map(e => e.id), [1, 2, 3, 4, 5, 6, 7])
  assert.strictEqual(entries[0].hotkey, 'F8')
  assert.notStrictEqual(entries[0].text, 'old search')
})

test('applying twice changes nothing', () => {
  const once = apply(base(), settings, readSearches(filled))
  assert.deepStrictEqual(changes(once, apply(once, settings, readSearches(filled))), [])
  assert.ok(changes(base(), once).includes('leagueId'))
})

test('explains Kalandra changes with old and new values', () => {
  const before = apply(base(), settings, readSearches(filled))
  const after = structuredClone(before)
  widget(after, 'stash-search').entries[3].text = 'new'
  widget(after, 'stash-search').entries.pop()
  widget(after, 'stash-prices').tabName = 'tab'
  widget(after, 'item-check').maps.selectedStats = [{ ref: 'New mod', decision: 'd--' }]
  after.leagueId = 'Standard'
  const old = widget(before, 'stash-search').entries
  assert.deepStrictEqual(explain(before, after), [
    `search Trash: ${old[3].text} to new`,
    'search Mine: removed',
    'mark New mod: added, d--',
    ...widget(before, 'item-check').maps.selectedStats.map(({ ref }) => `mark ${ref}: removed`),
    'leagueId: "My League" to "Standard"',
    'stash-prices.tabName: "kalandra" to "tab"'
  ])
  assert.deepStrictEqual(explain(before, before), [])
})

test('rejects a config without the expected widget', () => {
  const config = base()
  config.widgets.pop()
  assert.throws(() => apply(config, settings, readSearches(filled)), /Missing widget/)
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
const matching = (text, searches = filled) => readSearches(searches).filter(search => [...search.text.matchAll(/"([^"]+)"/g)].every(([, part]) => part.startsWith('!')
  ? !new RegExp(part.slice(1), 'i').test(text)
  : new RegExp(part, 'i').test(text))).map(search => search.name)
const DANGERS = chosen.map(({ example }) => example)
const HARMLESS = [
  'Players have 30% less Recovery Rate of Life and Energy Shield',
  'Players and their Minions deal no damage for 3 out of every 10 seconds',
  '+30% Monster Elemental Resistances',
  ...MODS.filter(mod => !chosen.includes(mod)).map(({ example }) => example)
]

test('searches stay under the game limit with every mod', () => {
  for (const { text } of readSearches(render(template, MODS))) assert.ok(text.length <= 250, text)
  assert.throws(() => readSearches(`## 1. Long\n\n\`\`\`text\n${'a'.repeat(251)}\n\`\`\``), /Long is over 250/)
})

test('an uncorrupted normal or magic waystone goes to alch', () => {
  assert.deepStrictEqual(matching(waystone({ rarity: 'Normal', revives: 5 })), ['To Alch'])
  assert.deepStrictEqual(matching(waystone({ rarity: 'Magic', revives: 4 })), ['To Alch'])
})

test('an uncorrupted normal or magic waystone goes to alch even with a dangerous mod', () => {
  for (const mod of DANGERS) {
    for (const rarity of ['Normal', 'Magic']) {
      assert.deepStrictEqual(matching(waystone({ rarity, mod, revives: 4 })), ['To Alch'])
      assert.deepStrictEqual(matching(waystone({ rarity, mod, revives: 4, end: 'Corrupted' })), ['Trash'])
    }
    assert.deepStrictEqual(matching(waystone({ mod, revives: 2 })), ['Trash'])
  }
})

test('a rare goes to exalt while a mod slot is open', () => {
  for (const revives of [1, 2, 3]) assert.deepStrictEqual(matching(waystone({ revives, pack: 40 })), ['To Exalt'])
})

test('an uncorrupted 6-mod rare goes to corrupt, even with big bonuses', () => {
  assert.deepStrictEqual(matching(waystone({})), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ item: 90, monster: 90 })), ['To Corrupt'])
})

test('one dangerous mod is enough to discard', () => {
  for (const mod of DANGERS)
    for (const tier of [14, 15, 16])
      for (const end of ['', 'Corrupted']) assert.deepStrictEqual(matching(waystone({ mod, tier, end, pack: 40 })), ['Trash'])
})

test('other mods change nothing', () => {
  for (const mod of HARMLESS) {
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

test('closes nothing when Kalandra is already closed', async () => {
  const app = fakeApp(() => true)
  await close({ ...app, running: () => false })
  assert.deepStrictEqual(app.calls, [])
})

test('closes Kalandra normally, without force', async () => {
  const app = fakeApp(() => true)
  await close(app)
  assert.deepStrictEqual(app.calls, [false])
})

test('forces the close when Kalandra does not answer', async () => {
  const app = fakeApp(force => force)
  await close(app)
  assert.deepStrictEqual(app.calls, [false, true])
})

test('refuses to continue when Kalandra stays open', async () => {
  await assert.rejects(close(fakeApp(() => false)), /still running/)
})

test('without dangerous mods nothing is discarded', () => {
  const safe = render(template, [])
  assert.doesNotMatch(safe, /\{/)
  const mod = MODS[0].example
  assert.deepStrictEqual(matching(waystone({ mod, revives: 2 }), safe), ['To Exalt'])
  assert.deepStrictEqual(matching(waystone({ mod }), safe), ['To Corrupt'])
  assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted' }), safe), ['Playable'])
  assert.deepStrictEqual(matching(waystone({ mod, end: 'Corrupted', pack: 40 }), safe), ['Playable', 'Juicy'])
})

test('local settings win over the public ones, key by key', () => {
  assert.deepStrictEqual(merge({ a: { x: 1, y: [1, 2] }, b: 1 }, { a: { y: [3], z: 4 } }), { a: { x: 1, y: [3], z: 4 }, b: 1 })
})

const fakePlan = calls => [
  { name: 'A', status: 'TO CHANGE', lines: ['a'], write: async () => { calls.push('A'); throw new Error('locked') } },
  { name: 'B', status: 'UP TO DATE', lines: [], write: () => calls.push('B') },
  { name: 'C', status: 'TO CHANGE', lines: ['c'], write: () => { calls.push('C') } }
]

test('applies only the approved plan', async () => {
  const calls = []
  const plan = fakePlan(calls)
  const other = fakePlan(calls)
  other[2].lines = ['something else']
  await assert.rejects(applyPlan(other, planId(plan)), /not the ones that were approved/)
  await assert.rejects(applyPlan(plan, undefined), /not the ones that were approved/)
  assert.deepStrictEqual(calls, [])
  assert.deepStrictEqual(await applyPlan(plan, planId(fakePlan([]))), [{ name: 'A', status: 'ERROR', lines: ['locked'] }, { name: 'C', status: 'APPLIED', lines: [] }])
  assert.deepStrictEqual(calls, ['A', 'C'])
})

test('planning writes nothing, applying writes the searches and a Kalandra backup', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-config-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const config = path.join(dir, 'config.json')
  const searches = path.join(dir, 'hero', 'searches.md')
  fs.writeFileSync(config, JSON.stringify(base()))
  const plan = () => [planSearches(filled, searches), planKalandra(settings, readSearches(filled), config)]
  const first = plan()
  assert.deepStrictEqual(first.map(({ status }) => status), ['TO CHANGE', 'TO CHANGE'])
  assert.deepStrictEqual(fs.readdirSync(dir), ['config.json'])
  await applyPlan(first, planId(first))
  assert.deepStrictEqual(plan().map(({ status, lines }) => [status, lines]), [['UP TO DATE', []], ['UP TO DATE', []]])
  assert.strictEqual(fs.readdirSync(dir).filter(name => name.startsWith('config-before-')).length, 1)
})
