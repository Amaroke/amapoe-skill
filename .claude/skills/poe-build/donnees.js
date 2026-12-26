const fs = require('node:fs')
const path = require('node:path')

const REPO = 'PathOfBuildingCommunity/PathOfBuilding-PoE2'
const TRADE = 'https://www.pathofexile.com/api/trade2/data/stats'
const OUT = path.join(__dirname, 'donnees')
const BASES = ['amulet', 'axe', 'belt', 'body', 'boots', 'bow', 'buckler', 'claw', 'crestshield', 'crossbow', 'dagger', 'flail', 'flask', 'focus', 'gloves', 'helmet', 'jewel', 'mace', 'quarterstaff', 'quiver', 'ring', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'targe', 'towershield', 'traptool', 'wand']
const MODS = { ModItem: 'objet', ModJewel: 'joyau', ModCharm: 'charme', ModFlask: 'flasque' }

const parseLua = source => {
  const token = /\s*(?:--[^\n]*\n\s*)*(?:"((?:[^"\\]|\\.)*)"|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)|([A-Za-z_]\w*)|([{}[\]=,;]))/y
  const next = () => {
    const match = token.exec(source)
    if (!match) throw new Error('Table Lua illisible')
    const [, text, number, word, sign] = match
    if (text !== undefined) return { value: text.replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c) }
    if (number !== undefined) return { value: Number(number) }
    if (word !== undefined) return { word, value: { true: true, false: false, nil: null }[word] }
    return { sign }
  }
  const peek = () => {
    const start = token.lastIndex
    const found = next()
    token.lastIndex = start
    return found
  }
  const expect = sign => {
    if (next().sign !== sign) throw new Error(`Table Lua illisible, ${sign} attendu`)
  }
  const read = () => {
    const first = next()
    if (first.sign !== '{') {
      if (first.value === undefined) throw new Error('Table Lua illisible')
      return first.value
    }
    const table = {}
    let index = 1
    while (peek().sign !== '}') {
      const start = token.lastIndex
      const item = next()
      if (item.sign === '[') {
        const key = read()
        expect(']')
        expect('=')
        table[key] = read()
      } else if (item.word && peek().sign === '=') {
        expect('=')
        table[item.word] = read()
      } else {
        token.lastIndex = start
        table[index++] = read()
      }
      if ([',', ';'].includes(peek().sign)) next()
    }
    next()
    return table
  }
  token.lastIndex = 0
  return read()
}

const list = table => {
  const found = []
  for (let i = 1; table?.[i] !== undefined; i++) found.push(table[i])
  return found
}
const parseReturn = lua => parseLua(lua.slice(lua.search(/^return\s*\{/m) + 'return'.length))

const readMods = (lua, domain, labels) => Object.values(parseReturn(lua))
  .filter(mod => ['Prefix', 'Suffix'].includes(mod.type))
  .map(mod => [
    domain,
    mod.type[0],
    mod.level,
    mod.group,
    list(mod),
    list(mod.weightKey).map((tag, i) => mod.weightVal[i + 1] > 0 ? tag : `!${tag}`),
    Object.keys(mod.tradeHashes ?? {}).map(id => labels.get(id)).filter(Boolean)
  ])

const readBases = lua => Object.fromEntries([...lua.matchAll(/^itemBases\["[^"]+"\] = (\{[\s\S]*?^\})/gm)]
  .map(([, table]) => parseLua(table))
  .filter(base => !base.hidden)
  .map(base => [base.name, {
    type: base.type,
    tags: Object.keys(base.tags).filter(tag => tag !== 'default'),
    ...(base.implicit && { implicit: base.implicit }),
    stats: base.armour ?? base.weapon ?? base.flask ?? base.charm ?? {},
    req: base.req ?? {}
  }]))

const readRunes = lua => Object.fromEntries(Object.entries(parseReturn(lua))
  .map(([name, slots]) => [name, Object.fromEntries(Object.entries(slots).map(([slot, mod]) => [slot, list(mod)]))]))

const kind = node => node.ascendancyName ? 'ascendance'
  : node.isKeystone ? 'keystone'
    : node.isNotable ? 'notable'
      : node.isJewelSocket ? 'joyau' : 'mineur'
const readPassives = tree => Object.fromEntries(Object.entries(tree.nodes)
  .map(([id, node]) => [id, [node.name, kind(node), (node.stats ?? []).join(' / ')]]))

const get = async url => {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' }, signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`${url} : HTTP ${response.status}`)
  return response
}

const write = (name, value) => {
  const lines = Array.isArray(value)
    ? `[\n${value.map(row => JSON.stringify(row)).join(',\n')}\n]\n`
    : `{\n${Object.entries(value).map(([key, row]) => `${JSON.stringify(key)}:${JSON.stringify(row)}`).join(',\n')}\n}\n`
  fs.writeFileSync(path.join(OUT, `${name}.json`), lines)
}

const main = async args => {
  const latest = async () => (await (await get(`https://api.github.com/repos/${REPO}/releases/latest`)).json()).tag_name
  const file = path.join(OUT, 'version.json')
  const current = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).pob : null
  const version = args.find(arg => !arg.startsWith('--')) ?? await latest()
  if (args.includes('--verifier')) return console.log(version === current ? `A JOUR : ${current}` : `A METTRE A JOUR : ${current} vers ${version}`)

  const text = async file => (await get(`https://raw.githubusercontent.com/${REPO}/${version}/src/${file}`)).text()
  const [stats, versions, runes, bases, mods] = await Promise.all([
    get(TRADE).then(response => response.json()),
    text('GameVersions.lua'),
    text('Data/ModRunes.lua'),
    Promise.all(BASES.map(name => text(`Data/Bases/${name}.lua`))),
    Promise.all(Object.keys(MODS).map(name => text(`Data/${name}.lua`)))
  ])
  const tree = versions.match(/treeVersionList = \{([^}]*)\}/)[1].match(/\w+/g).at(-1)
  const passives = JSON.parse(await text(`TreeData/${tree}/tree.json`))
  const entries = id => stats.result.find(group => group.id === id).entries
  const labels = new Map(entries('explicit').map(entry => [entry.id.replace('explicit.stat_', ''), entry.text]))

  const result = {
    affixes: mods.flatMap((lua, i) => readMods(lua, Object.values(MODS)[i], labels)),
    bases: Object.assign({}, ...bases.map(readBases)),
    runes: readRunes(runes),
    passifs: readPassives(passives),
    totaux: entries('pseudo').map(entry => entry.text).filter(label => /total|Movement/.test(label))
  }
  for (const [name, value] of Object.entries(result)) if (!Object.keys(value).length) throw new Error(`${name} : aucune donnée`)
  fs.mkdirSync(OUT, { recursive: true })
  for (const [name, value] of Object.entries(result)) write(name, value)
  write('version', { pob: version, arbre: tree })
  console.log(`ECRIT : ${version}, arbre ${tree}`)
}

module.exports = { parseLua, readBases, readMods, readRunes, readPassives }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
