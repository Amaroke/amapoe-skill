const test = require('node:test')
const assert = require('node:assert')
const { peers, median, stale, build } = require('./reference.js')

const me = { name: 'Moi', level: 91, dps: 80000 }
const row = (name, level, dps) => ({ url: `https://poe.ninja/${name}`, name, level, dps })
const DAY = 86400000
const now = Date.parse('2026-12-27')

test('prend les builds les plus proches en niveau et en DPS, sans le perso', () => {
  const rows = [row('Moi', 91, 80000), row('faible', 91, 8000), row('proche', 91, 75000), row('fort', 91, 900000), row('voisin', 92, 82000), row('nul', 91, 0)]
  assert.deepStrictEqual(peers(rows, me, 2).map(({ name }) => name), ['proche', 'voisin'])
})

test('calcule la médiane', () => {
  assert.strictEqual(median([5, 1, 3]), 3)
  assert.strictEqual(median([4, 1, 3, 2]), 2.5)
})

test('la référence se périme après sept jours, trois niveaux ou un changement de recherche', () => {
  const saved = { date: '2026-12-25', niveau: 91, builds: 'lien', coups: {} }
  assert.strictEqual(stale(saved, { level: 91, builds: 'lien' }, now), false)
  assert.strictEqual(stale(saved, { level: 93, builds: 'lien' }, now), false)
  assert.strictEqual(stale(saved, { level: 94, builds: 'lien' }, now), true)
  assert.strictEqual(stale(saved, { level: 91, builds: 'autre' }, now), true)
  assert.strictEqual(stale(saved, { level: 91, builds: 'lien' }, now + 6 * DAY), true)
  assert.strictEqual(stale(null, { level: 91, builds: 'lien' }, now), true)
})

test('mesure la médiane des builds lisibles et ignore les autres', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => row(`b${i}`, 91, 80000 + i))
  let active = 0
  let most = 0
  const measure = async ({ name }) => {
    most = Math.max(most, ++active)
    await new Promise(resolve => setTimeout(resolve, 5))
    active--
    if (name === 'b0') throw new Error('illisible')
    return { Physical: 100 * Number(name.slice(1)), Fire: 1000 }
  }
  const reference = await build(rows, { ...me, builds: 'lien' }, measure, now)
  assert.deepStrictEqual(reference, { date: '2026-12-27', niveau: 91, builds: 'lien', persos: 9, coups: { Physical: 500, Fire: 1000 } })
  assert.ok(most <= 4)
})

test('refuse une référence avec moins de cinq builds', async () => {
  await assert.rejects(build([row('a', 91, 80000)], { ...me, builds: 'lien' }, async () => ({ Physical: 1 }), now), /1 build/)
})
