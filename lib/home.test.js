const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { homeFolder } = require('./home.js')
const { readSettings } = require('./settings.js')

test('personal files live outside the plugin, which is replaced at each update', () => {
  assert.strictEqual(homeFolder({}), path.join(os.homedir(), 'amapoe'))
  assert.strictEqual(homeFolder({ AMAPOE_HOME: 'D:/poe' }), path.resolve('D:/poe'))
})

test('reads the personal settings over the defaults', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const file = path.join(folder, 'settings.local.json')
  assert.throws(() => readSettings(file), error => error.message.includes(file))
  fs.writeFileSync(file, JSON.stringify({ waystones: { discardFrom: 5 }, kalandra: { leagueId: 'My League' } }))
  const settings = readSettings(file)
  assert.strictEqual(settings.waystones.discardFrom, 5)
  assert.strictEqual(settings.kalandra.leagueId, 'My League')
  assert.strictEqual(settings.kalandra.language, 'en')
})
