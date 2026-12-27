const test = require('node:test')
const assert = require('node:assert')
const { planId, applyPlan } = require('./config.js')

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

test('information that moves does not change the approved plan', () => {
  const info = lines => ({ name: 'PRICES', status: 'INFO', lines })
  assert.strictEqual(planId([info(['1 chaos']), ...fakePlan([])]), planId([info(['2 chaos']), ...fakePlan([])]))
})
