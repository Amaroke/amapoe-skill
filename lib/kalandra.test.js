const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { merge } = require('./settings.js')
const { apply, changes, explain, close, planKalandra } = require('./kalandra.js')

const example = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'settings.local.example.json'), 'utf8'))
const settings = { ...merge(require('../settings.json'), example), trash: [{ mod: 'Bad mod', piece: 'bad' }, { mod: '#% maximum Player Resistances', piece: 'max' }] }
const searches = [{ name: 'To Alch', text: 'new search' }, { name: 'Trash', text: 'bad|max' }]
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
  assert.strictEqual(widget(after, 'stash-prices').tabName, 'kalandra')
  assert.deepStrictEqual(widget(after, 'experience-tracker').wmFlags, [])
})

test('red marks are exactly the trash mods, other marks are kept', () => {
  const config = base()
  widget(config, 'item-check').maps.selectedStats.push({ ref: 'Old red', decision: 'd--' }, { ref: 'Old red, green in profile 3', decision: 'd-g' })
  assert.deepStrictEqual(widget(apply(config, settings, searches), 'item-check').maps.selectedStats, [
    { ref: '#% maximum Player Resistances', decision: 'd-g' },
    { ref: 'Monsters are Evasive', decision: 'w--' },
    { ref: 'Old red, green in profile 3', decision: '--g' },
    { ref: 'Bad mod', decision: 'd--' }
  ])
})

test('updates a search by name, keeps its hotkey and the player searches', () => {
  const { entries } = widget(apply(base(), settings, searches), 'stash-search')
  assert.deepStrictEqual(entries, [
    { id: 1, name: 'To Alch', text: 'new search', hotkey: 'F8' },
    { id: 2, name: 'Trash', text: 'bad|max', hotkey: null },
    { id: 3, name: 'Mine', text: 'my search', hotkey: null }
  ])
})

test('replaces a renamed search and keeps its hotkey', () => {
  const config = base()
  widget(config, 'stash-search').entries.push({ id: 3, name: 'Playable', text: 'old good', hotkey: 'F9' })
  const { entries } = widget(apply(config, settings, [{ name: 'Good', text: 'new good' }]), 'stash-search')
  assert.deepStrictEqual(entries.map(({ name, hotkey }) => [name, hotkey]), [['Good', 'F9'], ['To Alch', 'F8'], ['Mine', null]])
})

test('removes a search that no longer exists', () => {
  const config = base()
  widget(config, 'stash-search').entries.push({ id: 3, name: 'Tablets To Exalt or Corrupt', text: 'old', hotkey: null })
  const { entries } = widget(apply(config, settings, searches), 'stash-search')
  assert.deepStrictEqual(entries.map(({ name }) => name), ['To Alch', 'Trash', 'Mine'])
})

test('drops the Sell searches that are no longer needed', () => {
  const config = base()
  widget(config, 'stash-search').entries.push({ id: 3, name: 'Sell 1', text: 'old', hotkey: 'F9' }, { id: 4, name: 'Sell 2', text: 'old', hotkey: null }, { id: 5, name: 'Sell mine', text: 'mine', hotkey: null })
  const names = list => widget(apply(config, settings, list), 'stash-search').entries.map(({ name, hotkey }) => [name, hotkey])
  assert.deepStrictEqual(names([{ name: 'Sell 1', text: 'new' }]), [['Sell 1', 'F9'], ['To Alch', 'F8'], ['Mine', null], ['Sell mine', null]])
  assert.deepStrictEqual(names([]).map(([name]) => name), ['To Alch', 'Mine', 'Sell 1', 'Sell 2', 'Sell mine'])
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
  widget(after, 'stash-prices').tabName = 'tab'
  widget(after, 'item-check').maps.selectedStats = [{ ref: 'New mod', decision: 'd--' }]
  after.leagueId = 'Standard'
  assert.deepStrictEqual(explain(before, after), [
    'search Trash: bad|max to new',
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
