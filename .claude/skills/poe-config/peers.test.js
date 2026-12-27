const test = require('node:test')
const assert = require('node:assert')
const { peers, median, stale, build } = require('./peers.js')

const me = { name: 'Me', level: 91, dps: 80000 }
const row = (name, level, dps) => ({ url: `https://poe.ninja/${name}`, name, level, dps })
const DAY = 86400000
const now = Date.parse('2026-12-27')

test('takes the closest builds in level and DPS, without the character', () => {
  const rows = [row('Me', 91, 80000), row('weak', 91, 8000), row('close', 91, 75000), row('strong', 91, 900000), row('neighbour', 92, 82000), row('zero', 91, 0)]
  assert.deepStrictEqual(peers(rows, me, 2).map(({ name }) => name), ['close', 'neighbour'])
})

test('computes the median', () => {
  assert.strictEqual(median([5, 1, 3]), 3)
  assert.strictEqual(median([4, 1, 3, 2]), 2.5)
})

test('the reference expires after seven days, three levels or a search change', () => {
  const saved = { date: '2026-12-25', level: 91, builds: 'link', hits: {} }
  assert.strictEqual(stale(saved, { level: 91, builds: 'link' }, now), false)
  assert.strictEqual(stale(saved, { level: 93, builds: 'link' }, now), false)
  assert.strictEqual(stale(saved, { level: 94, builds: 'link' }, now), true)
  assert.strictEqual(stale(saved, { level: 91, builds: 'other' }, now), true)
  assert.strictEqual(stale(saved, { level: 91, builds: 'link' }, now + 6 * DAY), true)
  assert.strictEqual(stale(null, { level: 91, builds: 'link' }, now), true)
})

test('measures the median of readable builds and skips the others', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => row(`b${i}`, 91, 80000 + i))
  let active = 0
  let most = 0
  const measure = async ({ name }) => {
    most = Math.max(most, ++active)
    await new Promise(resolve => setTimeout(resolve, 5))
    active--
    if (name === 'b0') throw new Error('unreadable')
    return { Physical: 100 * Number(name.slice(1)), Fire: 1000 }
  }
  const reference = await build(rows, { ...me, builds: 'link' }, measure, now)
  assert.deepStrictEqual(reference, { date: '2026-12-27', level: 91, builds: 'link', characters: 9, hits: { Physical: 500, Fire: 1000 } })
  assert.ok(most <= 4)
})

test('rejects a reference with fewer than five builds', async () => {
  await assert.rejects(build([row('a', 91, 80000)], { ...me, builds: 'link' }, async () => ({ Physical: 1 }), now), /1 readable/)
})
