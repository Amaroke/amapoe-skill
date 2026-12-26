const test = require('node:test')
const assert = require('node:assert')
const { parseLua, readBases, readMods, readRunes, readPassives } = require('./donnees.js')

const mods = `-- commentaire
return {
	["Life1"] = { type = "Prefix", affix = "Hale", "+(10-19) to maximum Life", level = 1, group = "Life", weightKey = { "helmet", "default", }, weightVal = { 1, 0 }, tradeHashes = { [3299347043] = { "+(10-19) to maximum Life" }, } },
	["Hybrid"] = { type = "Suffix", affix = "x", "(1-2)% increased \\"Armour\\"", "+3 to maximum Life", level = 78, group = "Hybrid", weightKey = { "default", }, weightVal = { 1 }, tradeHashes = { [1] = { "(1-2)% increased \\"Armour\\"" }, [3299347043] = { "+3 to maximum Life" }, } },
	["Special"] = { type = "Corrupted", affix = "", "autre", level = 1, group = "Autre", weightKey = { }, weightVal = { }, },
}`

test('lit une table Lua', () => {
  assert.deepStrictEqual(parseLua('{ 1, -2.5, "a\\"b", x = true, ["y z"] = { }, [12] = nil, }'), { 1: 1, 2: -2.5, 3: 'a"b', x: true, 'y z': {}, 12: null })
})

test('refuse une table Lua incomplète', () => {
  assert.throws(() => parseLua('{ 1, 2'), /Lua/)
})

test('garde les préfixes et suffixes avec leur libellé de trade', () => {
  const labels = new Map([['3299347043', '# to maximum Life']])
  assert.deepStrictEqual(readMods(mods, 'objet', labels), [
    ['objet', 'P', 1, 'Life', ['+(10-19) to maximum Life'], ['helmet', '!default'], ['# to maximum Life']],
    ['objet', 'S', 78, 'Hybrid', ['(1-2)% increased "Armour"', '+3 to maximum Life'], ['default'], ['# to maximum Life']]
  ])
})

test('lit les bases et ignore les bases cachées', () => {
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

test('lit les runes par emplacement', () => {
  const lua = 'return { ["Iron Rune"] = { ["weapon"] = { type = "Rune", "16% increased Physical Damage", levelReq = 0, bonded = { "secret", }, }, }, }'
  assert.deepStrictEqual(readRunes(lua), { 'Iron Rune': { weapon: ['16% increased Physical Damage'] } })
})

test('classe les passifs', () => {
  const tree = { nodes: {
    1: { name: 'A', isKeystone: true, stats: ['x', 'y'] },
    2: { name: 'B', isNotable: true, ascendancyName: 'Lich', stats: [] },
    3: { name: 'C', stats: ['z'] }
  } }
  assert.deepStrictEqual(readPassives(tree), { 1: ['A', 'keystone', 'x / y'], 2: ['B', 'ascendance', ''], 3: ['C', 'mineur', 'z'] })
})
