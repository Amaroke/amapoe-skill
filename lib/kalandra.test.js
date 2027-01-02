const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { merge } = require('./settings.js')
const { apply, changes, explain, close, planKalandra } = require('./kalandra.js')

const example = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'settings.local.example.json'), 'utf8'))
const settings = merge(require('../settings.json'), example)
const searches = [{ name: 'Good Breach Waystones', text: 'new search' }, { name: 'Juicy Breach Waystones', text: 'good|roll' }]
const base = () => ({
  configVersion: 86,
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
    { wmType: 'stash-prices', enabled: false, trashThreshold: { amount: 2, currency: 'div' } },
    { wmType: 'appraiser', enabled: false, tabName: 'other', searchBudget: 100, maxItems: 144 },
    { wmType: 'price-check', expeditionPrices: false, suggestedPrice: false },
    { wmType: 'stash-search', wmTitle: 'Map rolling', entries: [
      { id: 1, name: 'Good Breach Waystones', text: 'old search', hotkey: 'F8' },
      { id: 2, name: 'Mine', text: 'my search', hotkey: null }
    ] }
  ]
})
const widget = (config, type) => config.widgets.find(w => w.wmType === type)

test('applies the settings without changing the given config', () => {
  const before = base()
  const after = apply(before, settings, searches)
  assert.deepStrictEqual(before, base())
  assert.strictEqual(after.accountName, 'Account#1234')
  assert.strictEqual(after.leagueId, 'My League')
  assert.strictEqual(after.readClientLog, true)
  assert.strictEqual(after.screenReading.key, 'F6')
  assert.strictEqual(after.screenReading.showButton, true)
  assert.strictEqual(widget(after, 'item-check').hotkey, 'F7')
  assert.deepStrictEqual(widget(after, 'stash-prices'), { wmType: 'stash-prices', enabled: true, trashThreshold: { amount: 1, currency: 'chaos' } })
  assert.deepStrictEqual(widget(after, 'appraiser'), { wmType: 'appraiser', enabled: true, tabName: 'kalandra', searchBudget: 400, maxItems: 144 })
  assert.deepStrictEqual(widget(after, 'experience-tracker').wmFlags, [])
})

test('writes only keys that Kalandra already has', () => {
  const keys = config => [Object.keys(config), ...config.widgets.map(Object.keys)]
  assert.deepStrictEqual(keys(apply(base(), settings, searches)), keys(base()))
})

test('leaves every mark of the player alone', () => {
  const config = base()
  const marks = widget(config, 'item-check').maps.selectedStats
  marks.push({ ref: 'Red', decision: 'd--' }, { ref: 'Cleared', decision: '---' })
  assert.deepStrictEqual(widget(apply(config, settings, searches), 'item-check').maps.selectedStats, marks)
})

test('updates a search by name, keeps its hotkey and the player searches', () => {
  const { entries } = widget(apply(base(), settings, searches), 'stash-search')
  assert.deepStrictEqual(entries, [
    { id: 1, name: 'Good Breach Waystones', text: 'new search', hotkey: 'F8' },
    { id: 2, name: 'Juicy Breach Waystones', text: 'good|roll', hotkey: null },
    { id: 3, name: 'Mine', text: 'my search', hotkey: null }
  ])
})

test('removes the searches that no longer exist', () => {
  const config = base()
  const old = ['Playable', 'Good', 'Juicy +', 'Good Tablets', 'Juicy + Tablets', 'Other Tablets', 'Tablets To Exalt or Corrupt', 'To Alch', 'To Exalt', 'To Corrupt', 'Trash', 'Tablets To Alch', 'Juicy', 'Juicy Tablets', 'Breach Farm Waystones', 'Breach Farm Tablets', 'Good Wraeclast', 'Juicy Wraeclast', 'Good Breach', 'Juicy Breach', 'Good Breach Tablets', 'Juicy Breach Tablets']
  widget(config, 'stash-search').entries.push(...old.map((name, i) => ({ id: i + 3, name, text: 'old', hotkey: null })))
  const { entries } = widget(apply(config, settings, searches), 'stash-search')
  assert.deepStrictEqual(entries.map(({ name }) => name), ['Good Breach Waystones', 'Juicy Breach Waystones', 'Mine'])
})

test('removes the old Sell searches and keeps those of the player', () => {
  const config = base()
  widget(config, 'stash-search').entries.push({ id: 3, name: 'Sell 1', text: 'old', hotkey: 'F9' }, { id: 4, name: 'Sell 12', text: 'old', hotkey: null }, { id: 5, name: 'Sell mine', text: 'mine', hotkey: null })
  const { entries } = widget(apply(config, settings, searches), 'stash-search')
  assert.deepStrictEqual(entries.map(({ name }) => name), ['Good Breach Waystones', 'Juicy Breach Waystones', 'Mine', 'Sell mine'])
})

test('applying twice changes nothing', () => {
  const once = apply(base(), settings, searches)
  assert.deepStrictEqual(changes(once, apply(once, settings, searches)), [])
  assert.ok(changes(base(), once).includes('leagueId'))
})

test('explains Kalandra changes with old and new values', () => {
  const before = apply(base(), settings, searches)
  const after = structuredClone(before)
  widget(after, 'stash-search').entries[1].text = 'new'
  widget(after, 'stash-search').entries.pop()
  widget(after, 'appraiser').tabName = 'tab'
  widget(after, 'item-check').maps.selectedStats = [{ ref: 'New mod', decision: 'd--' }]
  after.leagueId = 'Standard'
  assert.deepStrictEqual(explain(before, after), [
    'search Juicy Breach Waystones: good|roll to new',
    'search Mine: removed',
    'mark New mod: added, d--',
    ...widget(before, 'item-check').maps.selectedStats.map(({ ref }) => `mark ${ref}: removed`),
    'leagueId: "My League" to "Standard"',
    'appraiser.tabName: "kalandra" to "tab"'
  ])
  assert.deepStrictEqual(explain(before, before), [])
})

test('rejects a config without the expected widget', () => {
  const config = base()
  config.widgets.pop()
  assert.throws(() => apply(config, settings, searches), /Missing widget/)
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

test('planning writes nothing, applying writes the config and a backup', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-config-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'config.json')
  fs.writeFileSync(file, JSON.stringify(base()))
  const plan = planKalandra(settings, searches, file)
  assert.strictEqual(plan.status, 'TO CHANGE')
  assert.deepStrictEqual(fs.readdirSync(dir), ['config.json'])
  await plan.write()
  const again = planKalandra(settings, searches, file)
  assert.deepStrictEqual([again.status, again.lines], ['UP TO DATE', []])
  assert.strictEqual(fs.readdirSync(dir).filter(name => name.startsWith('config-before-')).length, 1)
})
