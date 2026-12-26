const test = require('node:test')
const assert = require('node:assert')
const { searchUrl, closest, toNumber } = require('./proches.js')

test('filtre le classement par niveau et le trie par DPS', () => {
  const url = new URL(searchUrl('https://poe.ninja/poe2/builds/ligue?class=Master+at+Arms&skills=Charged+Slash', 91))
  assert.deepStrictEqual(Object.fromEntries(url.searchParams), { class: 'Master at Arms', skills: 'Charged Slash', 'min-level': '88', 'max-level': '94', sort: 'dps' })
  assert.throws(() => searchUrl('https://exemple.com/', 91), /poe\.ninja/)
})

test('lit les nombres abrégés', () => {
  assert.deepStrictEqual(['364k', '4.7k', '1.1M', '532', '1,203'].map(toNumber), [364000, 4700, 1100000, 532, 1203])
})

test('garde les plus proches en niveau, meilleurs en DPS et en EHP', () => {
  const row = (name, level, ehp, dps) => ({ name, level, ehp, dps })
  const rows = [row('loin', 94, 30000, 300000), row('fragile', 91, 9000, 400000), row('faible', 91, 40000, 20000), row('b', 92, 25000, 90000), row('a', 91, 21000, 80000), row('c', 90, 21000, 110000), row('moi', 91, 20000, 70000)]
  assert.deepStrictEqual(closest(rows, { level: 91, dps: 71000, ehp: 19000 }).map(({ name }) => name), ['a', 'c', 'b'])
})
