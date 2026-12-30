const test = require('node:test')
const assert = require('node:assert')
const { planId, applyPlan, explainWaystones } = require('./config.js')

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

test('explains the waystone scores for the character', () => {
  const stats = { PhysicalMaximumHitTaken: 4001.6, FireMaximumHitTaken: 12000, ColdMaximumHitTaken: 12000, LightningMaximumHitTaken: 12000, ChaosMaximumHitTaken: 9000, LifeRegenRecovery: -89.4 }
  const choice = { trash: [{ mod: 'A', reason: 'danger 5 of 5' }], risky: [{ mod: 'B' }, { mod: 'C' }], kept: [{ mod: 'D', reason: 'your choice' }], scores: [{ mod: 'B', danger: 4, change: 'no life regeneration' }] }
  assert.deepStrictEqual(explainWaystones(stats, choice, [['B', 'C']]), [
    'character: physical 4002, fire 12000, cold 12000, lightning 12000, chaos 9000, life regeneration -89',
    'score 4: B (no life regeneration)',
    'discarded alone: A (danger 5 of 5)',
    'discarded with another one: B',
    'discarded with another one: C',
    'pair not searched, no room left: B + C',
    'accepted: D (your choice)'
  ])
})
