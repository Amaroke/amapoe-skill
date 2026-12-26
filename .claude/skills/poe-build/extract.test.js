const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const xml = `<PathOfBuilding2><Build level="88" className="Duelist" ascendClassName="Master at Arms"><PlayerStat stat="Life" value="2326"/><PlayerStat stat="EnergyShield" value="40"/></Build>
<Tree activeSpec="1"><Spec nodes="658,2491,28492" treeVersion="1_0"><WeaponSet1 nodes="658"/><WeaponSet2 nodes=""/></Spec></Tree>
<Items><Item id="6">
Rarity: RARE
Test Edge
Balanced Longsword
Prefix: {range:0.292}LocalIncreasedPhysicalDamagePercent5
Sockets: S S
Rune: Farrul&apos;s Rune of the Hunt
LevelReq: 79
Implicits: 1
{enchant}{rune}36% increased Physical Damage
{tags:physical}{prefix}{range:0.291667}(110-134)% increased Physical Damage
{tags:life}{suffix}{range:0.5}Leech (7-7.9)% of Physical Attack Damage as Life
{prefix}Adds 5 to 149 Lightning Damage
{prefix}{range:1}+(80-99) to maximum Life
</Item><Slot name="Weapon 1" itemId="6"/><Slot name="Weapon 2" itemId="0"/></Items>
<Skills><SkillSet id="1"><Skill enabled="true" label=""/><Skill enabled="true" label=""/><Skill enabled="false"><Gem nameSpec="Vide" level="1" enabled="true"/></Skill><Skill enabled="true" set1="true" set2="false" set3="true"><Gem nameSpec="Charged Slash" level="20" quality="10" enabled="true"/><Gem nameSpec="Rage" level="1" quality="0" enabled="true"/></Skill><Skill enabled="false"><Gem nameSpec="Vide" level="1" quality="0" enabled="true"/></Skill></SkillSet></Skills></PathOfBuilding2>`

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
  assert.ok(items[0].lines.includes('Rune: Farrul\'s Rune of the Hunt'))
  assert.deepEqual(empty, ['Weapon 2'])
  assert.equal(stats.Life, 2326)
})

test('expose les passifs', async () => {
  const { tree } = await run()
  assert.equal(tree.nodes, '658,2491,28492')
  assert.deepEqual(tree.sets, { WeaponSet1: '658', WeaponSet2: '' })
})

test('donne le build et ses skills actifs', async () => {
  const { build, skills, stats } = await run()
  assert.deepEqual(build, { level: 88, class: 'Duelist', ascendancy: 'Master at Arms' })
  assert.deepEqual(skills, [{ sets: [1, 3], gems: ['Charged Slash 20/10', 'Rage 1'] }])
  assert.equal(stats.EnergyShield, 40)
})

test('garde le build brut pour le simulateur', async () => {
  assert.equal((await run()).xml, xml)
})
