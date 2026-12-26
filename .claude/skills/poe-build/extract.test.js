const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const { execFileSync } = require('node:child_process')

const xml = `<PathOfBuilding2><Build level="88"><PlayerStat stat="Life" value="2326"/></Build>
<Tree activeSpec="1"><Spec nodes="658,2491,28492" treeVersion="1_0"><WeaponSet1 nodes="658"/><WeaponSet2 nodes=""/></Spec></Tree>
<Items><Item id="6">
Rarity: RARE
Test Edge
Balanced Longsword
Prefix: {range:0.292}LocalIncreasedPhysicalDamagePercent5
Sockets: S S
Rune: Greater Iron Rune
LevelReq: 79
Implicits: 1
{enchant}{rune}36% increased Physical Damage
{tags:physical}{prefix}{range:0.291667}(110-134)% increased Physical Damage
{tags:life}{suffix}{range:0.5}Leech (7-7.9)% of Physical Attack Damage as Life
{prefix}Adds 5 to 149 Lightning Damage
{prefix}{range:1}+(80-99) to maximum Life
</Item><Slot name="Weapon 1" itemId="6"/><Slot name="Weapon 2" itemId="0"/></Items></PathOfBuilding2>`

const run = async () => {
  const code = zlib.deflateSync(Buffer.from(xml)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')
  const document = { querySelectorAll: () => [{ value: 'x' }, { value: code }] }
  const source = fs.readFileSync(path.join(__dirname, 'extract.js'), 'utf8').trim().replace(/\nresult$/, '\nreturn result')
  const AsyncFunction = (async () => {}).constructor
  return new AsyncFunction('document', source)(document)
}

test('résout les jets exacts', async () => {
  const { lines } = (await run()).items[0]
  assert.ok(lines.includes('117% increased Physical Damage'))
  assert.ok(lines.includes('Leech 7.5% of Physical Attack Damage as Life'))
  assert.ok(lines.includes('+99 to maximum Life'))
  assert.ok(lines.includes('Adds 5 to 149 Lightning Damage'))
})

test('garde les runes et les emplacements', async () => {
  const { items, empty, stats } = await run()
  assert.equal(items[0].slot, 'Weapon 1')
  assert.ok(items[0].lines.includes('Rune: Greater Iron Rune'))
  assert.deepEqual(empty, ['Weapon 2'])
  assert.equal(stats.Life, 2326)
})

test('expose les passifs', async () => {
  const { tree } = await run()
  assert.equal(tree.nodes, '658,2491,28492')
  assert.deepEqual(tree.sets, { WeaponSet1: '658', WeaponSet2: '' })
})

test('compare deux arbres', () => {
  const out = execFileSync('node', [path.join(__dirname, 'passifs.js'), '658,28492', '658,32349'], { encoding: 'utf8' })
  const [mine, reference] = out.split('## Référence seulement')
  assert.match(mine, /28492 Iron Reflexes/)
  assert.match(reference, /32349 Giant's Blood.*Two-Handed/)
  assert.doesNotMatch(reference, /\n658 /)
})

test('refuse un identifiant inconnu', () => {
  assert.throws(() => execFileSync('node', [path.join(__dirname, 'passifs.js'), '1', '658'], { stdio: 'pipe' }))
})
