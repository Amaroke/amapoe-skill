const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { parseLua, readBases, readMods, readRunes, readPassives, current, save, ready } = require('./data.js')

const mods = `-- comment
return {
	["Life1"] = { type = "Prefix", affix = "Hale", "+(10-19) to maximum Life", level = 1, group = "Life", weightKey = { "helmet", "default", }, weightVal = { 1, 0 }, tradeHashes = { [3299347043] = { "+(10-19) to maximum Life" }, } },
	["Hybrid"] = { type = "Suffix", affix = "x", "(1-2)% increased \\"Armour\\"", "+3 to maximum Life", level = 78, group = "Hybrid", weightKey = { "default", }, weightVal = { 1 }, tradeHashes = { [1] = { "(1-2)% increased \\"Armour\\"" }, [3299347043] = { "+3 to maximum Life" }, } },
	["Special"] = { type = "Corrupted", affix = "", "other", level = 1, group = "Other", weightKey = { }, weightVal = { }, },
}`

test('reads a Lua table', () => {
  assert.deepStrictEqual(parseLua('{ 1, -2.5, "a\\"b", x = true, ["y z"] = { }, [12] = nil, }'), { 1: 1, 2: -2.5, 3: 'a"b', x: true, 'y z': {}, 12: null })
})

test('rejects an incomplete Lua table', () => {
  assert.throws(() => parseLua('{ 1, 2'), /Lua/)
})

test('keeps prefixes and suffixes with their trade label', () => {
  const labels = new Map([['3299347043', '# to maximum Life']])
  assert.deepStrictEqual(readMods(mods, 'item', labels), [
    ['item', 'P', 1, 'Life', ['+(10-19) to maximum Life'], ['helmet', '!default'], ['# to maximum Life']],
    ['item', 'S', 78, 'Hybrid', ['(1-2)% increased "Armour"', '+3 to maximum Life'], ['default'], ['# to maximum Life']]
  ])
})

test('reads bases and skips hidden ones', () => {
  const lua = `return function(itemBases)
itemBases["a"] = {
	name = "Rusted Greathelm",
	type = "Helmet",
	tags = { helmet = true, str_armour = true, },
	implicit = "x",
	armour = { Armour = 29, },
	req = { level = 12, str = 19, },
}
itemBases["b"] = {
	name = "Secret",
	type = "Helmet",
	hidden = true,
	tags = { },
	req = { },
}
end`
  assert.deepStrictEqual(readBases(lua), {
    'Rusted Greathelm': { type: 'Helmet', tags: ['helmet', 'str_armour'], implicit: 'x', stats: { Armour: 29 }, req: { level: 12, str: 19 } }
  })
})

test('reads runes by slot', () => {
  const lua = 'return { ["Iron Rune"] = { ["weapon"] = { type = "Rune", "16% increased Physical Damage", levelReq = 0, bonded = { "secret", }, }, }, }'
  assert.deepStrictEqual(readRunes(lua), { 'Iron Rune': { weapon: ['16% increased Physical Damage'] } })
})

test('sorts passives by kind', () => {
  const tree = { nodes: {
    1: { name: 'A', isKeystone: true, stats: ['x', 'y'] },
    2: { name: 'B', isNotable: true, ascendancyName: 'Lich', stats: [] },
    3: { name: 'C', stats: ['z'] }
  } }
  assert.deepStrictEqual(readPassives(tree), { 1: ['A', 'keystone', 'x / y'], 2: ['B', 'ascendancy', ''], 3: ['C', 'minor', 'z'] })
})

test('downloads the data only once', async t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-data-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  let calls = 0
  const fetchData = async () => ({ runes: { a: 1, calls: ++calls }, version: { pob: 'v1', tree: '1_0' } })
  assert.deepStrictEqual(await ready({ folder, fetchData }), { pob: 'v1', tree: '1_0' })
  assert.deepStrictEqual(await ready({ folder, fetchData }), { pob: 'v1', tree: '1_0' })
  assert.strictEqual(calls, 1)
  assert.deepStrictEqual(fs.readdirSync(folder).sort(), ['runes.json', 'version.json'])
  assert.throws(() => save({ runes: {}, version: { pob: 'v2' } }, folder), /runes: no data/)
  assert.strictEqual(current(folder).pob, 'v1')
})
