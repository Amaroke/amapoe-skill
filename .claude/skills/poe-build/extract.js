const code = [...document.querySelectorAll('input')].map(i => i.value).sort((a, b) => b.length - a.length)[0]
const bytes = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const xml = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).text()
const decode = text => text?.replace(/&(apos|quot|lt|gt|amp);/g, (_, name) => ({ apos: "'", quot: '"', lt: '<', gt: '>', amp: '&' })[name])
const attr = (tag, name) => decode((tag.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1])
const slots = {}
for (const tag of xml.match(/<Slot [^>]*>/g) || []) slots[attr(tag, 'itemId')] = attr(tag, 'name')
const empty = (xml.match(/<Slot [^>]*itemId="0"[^>]*>/g) || []).map(t => attr(t, 'name'))
const roll = line => {
  const range = (line.match(/\{range:([\d.]+)\}/) || [])[1]
  if (range === undefined) return line
  return line.replace(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g, (_, min, max) => {
    const digits = /\./.test(min + max) ? 1 : 0
    return String(+(+min + (max - min) * range).toFixed(digits))
  })
}
const items = (xml.match(/<Item [\s\S]*?<\/Item>/g) || []).map(raw => {
  const text = raw.split('\n').map(roll).join('\n').replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, '').replace(/(Unique ID|Crafted|LevelReq|Implicits):.*/g, '')
  const lines = decode(text).split('\n').map(l => l.trim()).filter(Boolean)
  return { slot: slots[attr(raw, 'id')] || 'Joyau', lines }
})
const wanted = /^(TotalDPS|CombinedDPS|FullDPS|Speed|CritChance|CritMultiplier|Str|ReqStr|Dex|ReqDex|Int|ReqInt|TotalEHP|PhysicalMaximumHitTaken|ChaosMaximumHitTaken|Life|Mana|Spirit|SpiritUnreserved|Armour|Evasion|EnergyShield|Ward|DeflectChance|EffectiveBlockChance|\w+Resist|\w+ResistOverCap|EffectiveMovementSpeedMod)$/
const stats = Object.fromEntries((xml.match(/<PlayerStat [^>]*>/g) || []).map(t => [attr(t, 'stat'), +attr(t, 'value')]).filter(([k]) => wanted.test(k)))
const spec = (xml.match(/<Spec [\s\S]*?<\/Spec>/) || [''])[0]
const sets = Object.fromEntries((spec.match(/<WeaponSet\d [^>]*>/g) || []).map(t => [t.match(/WeaponSet\d/)[0], attr(t, 'nodes')]))
const tree = { nodes: attr(spec, 'nodes'), sets }
const head = (xml.match(/<Build [^>]*>/) || [''])[0]
const build = { level: +attr(head, 'level'), class: attr(head, 'className'), ascendancy: attr(head, 'ascendClassName') }
const skills = (xml.match(/<Skill [^>]*enabled="true"[^>]*(?<!\/)>[\s\S]*?<\/Skill>/g) || [])
  .map(group => ({
    sets: [1, 2, 3].filter(set => attr(group.match(/<Skill [^>]*>/)[0], `set${set}`) !== 'false'),
    gems: (group.match(/<Gem [^>]*>/g) || []).filter(gem => attr(gem, 'enabled') !== 'false').map(gem => `${attr(gem, 'nameSpec')} ${attr(gem, 'level')}${+attr(gem, 'quality') ? `/${attr(gem, 'quality')}` : ''}`)
  }))
  .filter(({ gems }) => gems.length)
const result = { build, stats, skills, items, empty, tree, xml }
result
