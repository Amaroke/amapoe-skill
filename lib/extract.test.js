const test = require('node:test')
const assert = require('node:assert')
const { extract } = require('./extract.js')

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
<Skills><SkillSet id="1"><Skill enabled="true" label=""/><Skill enabled="true" label=""/><Skill enabled="false"><Gem nameSpec="Empty" level="1" enabled="true"/></Skill><Skill enabled="true" set1="true" set2="false" set3="true"><Gem nameSpec="Charged Slash" level="20" quality="10" enabled="true"/><Gem nameSpec="Rage" level="1" quality="0" enabled="true"/></Skill><Skill enabled="false"><Gem nameSpec="Empty" level="1" quality="0" enabled="true"/></Skill></SkillSet></Skills></PathOfBuilding2>`

const run = async () => extract(xml)

test('resolves exact rolls', async () => {
  const { lines } = (await run()).items[0]
  assert.ok(lines.includes('117% increased Physical Damage'))
  assert.ok(lines.includes('Leech 7.5% of Physical Attack Damage as Life'))
  assert.ok(lines.includes('+99 to maximum Life'))
  assert.ok(lines.includes('Adds 5 to 149 Lightning Damage'))
})

test('keeps runes and slots', async () => {
  const { items, empty, stats } = await run()
  assert.equal(items[0].slot, 'Weapon 1')
  assert.ok(items[0].lines.includes('Rune: Farrul\'s Rune of the Hunt'))
  assert.deepEqual(empty, ['Weapon 2'])
  assert.equal(stats.Life, 2326)
})

test('exposes the passives', async () => {
  const { tree } = await run()
  assert.equal(tree.nodes, '658,2491,28492')
  assert.deepEqual(tree.sets, { WeaponSet1: '658', WeaponSet2: '' })
})

test('gives the build and its active skills', async () => {
  const { build, skills, stats } = await run()
  assert.deepEqual(build, { level: 88, class: 'Duelist', ascendancy: 'Master at Arms' })
  assert.deepEqual(skills, [{ sets: [1, 3], gems: ['Charged Slash 20/10', 'Rage 1'] }])
  assert.equal(stats.EnergyShield, 40)
})

test('keeps the raw build for the simulator', async () => {
  assert.equal((await run()).xml, xml)
})

test('separates the affixes from runes and implicits', async () => {
  const { items: [item] } = await run()
  assert.deepEqual(item.affixes, ['117% increased Physical Damage', 'Leech 7.5% of Physical Attack Damage as Life', 'Adds 5 to 149 Lightning Damage', '+99 to maximum Life'])
})

test('gives the socket of each jewel', () => {
  const { items } = extract('<Items><Item id="3">\nRarity: RARE\nTest\nDiamond\nImplicits: 0\n12% increased Armour\n</Item></Items><Sockets><Socket itemId="3" nodeId="2491"/></Sockets>')
  assert.equal(items[0].node, '2491')
})
