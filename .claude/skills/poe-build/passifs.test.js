const test = require('node:test')
const assert = require('node:assert')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const run = (...args) => execFileSync('node', [path.join(__dirname, 'passifs.js'), ...args], { encoding: 'utf8', stdio: 'pipe' })

test('compare deux arbres', () => {
  const [mine, reference] = run('658,28492', '658,32349').split('## Référence seulement')
  assert.match(mine, /28492 Iron Reflexes/)
  assert.match(reference, /32349 Giant's Blood.*Two-Handed/)
  assert.doesNotMatch(reference, /\n658 /)
})

test('marche sans perso de référence', () => {
  const out = run('658,28492')
  assert.match(out, /28492 Iron Reflexes/)
  assert.doesNotMatch(out, /Référence seulement|Joueur seulement/)
})

test('refuse un identifiant inconnu', () => {
  assert.throws(() => run('1', '658'), /Passif inconnu/)
  assert.throws(() => run('1'), /Passif inconnu/)
})
