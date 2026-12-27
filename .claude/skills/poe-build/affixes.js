const { load, ready } = require('../../../lib/data.js')

const cache = {}
const data = name => cache[name] ??= load(name)

const DOMAINS = { Jewel: 'jewel', Charm: 'charm', Flask: 'flask' }

const findBase = name => {
  const found = Object.keys(data('bases')).find(base => base.toLowerCase() === name.toLowerCase())
  if (found) return { name: found, ...data('bases')[found] }
  const close = Object.keys(data('bases')).filter(base => base.toLowerCase().includes(name.toLowerCase())).slice(0, 10)
  throw new Error(`Unknown base: ${name}${close.length ? `, close matches: ${close.join(', ')}` : ''}`)
}

const listBases = (type, attributes = []) => {
  const types = [...new Set(Object.values(data('bases')).map(base => base.type))]
  const wanted = types.find(known => known.toLowerCase() === type.toLowerCase())
  if (!wanted) throw new Error(`Unknown type: ${type}, types: ${types.join(', ')}`)
  return Object.entries(data('bases'))
    .filter(([, base]) => base.type === wanted)
    .filter(([, { req }]) => !attributes.length || ['str', 'dex', 'int'].every(attribute => attributes.includes(attribute) === Boolean(req[attribute])))
    .map(([name, base]) => ({ name, ...base }))
    .sort((a, b) => (a.req.level ?? 0) - (b.req.level ?? 0))
}

const canRoll = (keys, tags) => {
  const key = keys.find(key => ['default', ...tags].includes(key.replace('!', '')))
  return Boolean(key) && !key.startsWith('!')
}

const topMods = name => {
  const base = findBase(name)
  const domain = DOMAINS[base.type] ?? 'item'
  const best = new Map()
  for (const [modDomain, side, level, , lines, keys, trade] of data('affixes')) {
    if (modDomain !== domain || !canRoll(keys, base.tags)) continue
    const text = lines.join(' / ')
    const key = side + text.replace(/\(?\d[\d.]*(?:-\d[\d.]*\))?/g, '#')
    if (!best.has(key) || best.get(key).level < level) best.set(key, { side, level, text, trade })
  }
  return [...best.values()].sort((a, b) => a.side.localeCompare(b.side))
}

const runesFor = name => {
  const { type, tags } = findBase(name)
  const has = tag => tags.includes(tag)
  const broad = ['wand', 'staff', 'sceptre'].some(has) ? 'caster' : has('weapon') ? 'weapon' : has('armour') ? 'armour' : null
  const slots = [...new Set([broad, type.toLowerCase(), ...['shield', 'sword'].filter(has)])]
  return Object.fromEntries(Object.entries(data('runes'))
    .map(([rune, found]) => [rune, slots.flatMap(slot => found[slot] ?? [])])
    .filter(([, lines]) => lines.length))
}

const describe = ({ name, type, implicit, stats, req }) => `${name} [${type}] ${JSON.stringify(stats)} requires ${JSON.stringify(req)}${implicit ? ` implicit: ${implicit}` : ''}`

const main = ([option, ...rest]) => {
  if (option === '--bases') return listBases(rest[0] ?? '', rest.slice(1)).map(describe)
  if (option === '--totals') return data('totals')
  if (!option) throw new Error('Usage: node affixes.js "<base>", or --bases <type> [str] [dex] [int], or --totals')
  return [
    describe(findBase(option)),
    '',
    '## Affixes, top tier',
    ...topMods(option).map(({ side, level, text, trade }) => `${side} ${level} ${text}${trade.length ? ` => ${trade.join(' + ')}` : ''}`),
    '',
    '## Runes',
    ...Object.entries(runesFor(option)).map(([rune, lines]) => `${rune}: ${lines.join(' / ')}`)
  ]
}

module.exports = { findBase, listBases, topMods, runesFor }

if (require.main === module) {
  try {
    console.log(main(process.argv.slice(2)).join('\n'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
