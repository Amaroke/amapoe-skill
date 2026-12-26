const load = name => require(`./donnees/${name}.json`)
const bases = load('bases')
const mods = load('affixes')
const runes = load('runes')

const DOMAINS = { Jewel: 'joyau', Charm: 'charme', Flask: 'flasque' }

const findBase = name => {
  const found = Object.keys(bases).find(base => base.toLowerCase() === name.toLowerCase())
  if (found) return { name: found, ...bases[found] }
  const close = Object.keys(bases).filter(base => base.toLowerCase().includes(name.toLowerCase())).slice(0, 10)
  throw new Error(`Base inconnue : ${name}${close.length ? `, proches : ${close.join(', ')}` : ''}`)
}

const listBases = (type, attributes = []) => {
  const types = [...new Set(Object.values(bases).map(base => base.type))]
  const wanted = types.find(known => known.toLowerCase() === type.toLowerCase())
  if (!wanted) throw new Error(`Type inconnu : ${type}, types : ${types.join(', ')}`)
  return Object.entries(bases)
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
  const domain = DOMAINS[base.type] ?? 'objet'
  const best = new Map()
  for (const [modDomain, side, level, , lines, keys, trade] of mods) {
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
  return Object.fromEntries(Object.entries(runes)
    .map(([rune, found]) => [rune, slots.flatMap(slot => found[slot] ?? [])])
    .filter(([, lines]) => lines.length))
}

const describe = ({ name, type, implicit, stats, req }) => `${name} [${type}] ${JSON.stringify(stats)} requis ${JSON.stringify(req)}${implicit ? ` implicite : ${implicit}` : ''}`

const main = ([option, ...rest]) => {
  if (option === '--bases') return listBases(rest[0] ?? '', rest.slice(1)).map(describe)
  if (option === '--totaux') return load('totaux')
  if (!option) throw new Error('Usage : node affixes.js "<base>", ou --bases <type> [str] [dex] [int], ou --totaux')
  return [
    describe(findBase(option)),
    '',
    '## Affixes, palier max',
    ...topMods(option).map(({ side, level, text, trade }) => `${side} ${level} ${text}${trade.length ? ` => ${trade.join(' + ')}` : ''}`),
    '',
    '## Runes',
    ...Object.entries(runesFor(option)).map(([rune, lines]) => `${rune} : ${lines.join(' / ')}`)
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
