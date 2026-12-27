const test = require('node:test')
const assert = require('node:assert')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const run = (...args) => execFileSync('node', [path.join(__dirname, 'passives.js'), ...args], { encoding: 'utf8', stdio: 'pipe' })

test('compares two trees', () => {
  const [mine, reference] = run('658,28492', '658,32349').split('## Reference only')
  assert.match(mine, /28492 Iron Reflexes/)
  assert.match(reference, /32349 Giant's Blood.*Two-Handed/)
  assert.doesNotMatch(reference, /\n658 /)
})

test('works without a reference character', () => {
  const out = run('658,28492')
  assert.match(out, /28492 Iron Reflexes/)
  assert.doesNotMatch(out, /Reference only|Yours only/)
})

test('rejects an unknown id', () => {
  assert.throws(() => run('1', '658'), /Unknown passive/)
  assert.throws(() => run('1'), /Unknown passive/)
})
