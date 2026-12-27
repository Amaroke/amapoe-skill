const fs = require('node:fs')
const path = require('node:path')
const { inHome } = require('./home.js')

const REPO = 'PathOfBuildingCommunity/PathOfBuilding-PoE2'
const TRADE = 'https://www.pathofexile.com/api/trade2/data/stats'
const OUT = inHome('data')
const BASES = ['amulet', 'axe', 'belt', 'body', 'boots', 'bow', 'buckler', 'claw', 'crestshield', 'crossbow', 'dagger', 'flail', 'flask', 'focus', 'gloves', 'helmet', 'jewel', 'mace', 'quarterstaff', 'quiver', 'ring', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'targe', 'towershield', 'traptool', 'wand']
const MODS = { ModItem: 'item', ModJewel: 'jewel', ModCharm: 'charm', ModFlask: 'flask' }

const parseLua = source => {
  const token = /\s*(?:--[^\n]*\n\s*)*(?:"((?:[^"\\]|\\.)*)"|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)|([A-Za-z_]\w*)|([{}[\]=,;]))/y
  const next = () => {
    const match = token.exec(source)
    if (!match) throw new Error('Unreadable Lua table')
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
    if (next().sign !== sign) throw new Error(`Unreadable Lua table, expected ${sign}`)
  }
  const read = () => {
    const first = next()
    if (first.sign !== '{') {
      if (first.value === undefined) throw new Error('Unreadable Lua table')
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

const kind = node => node.ascendancyName ? 'ascendancy'
  : node.isKeystone ? 'keystone'
    : node.isNotable ? 'notable'
      : node.isJewelSocket ? 'jewel socket' : 'minor'
const readPassives = tree => Object.fromEntries(Object.entries(tree.nodes)
  .map(([id, node]) => [id, [node.name, kind(node), (node.stats ?? []).join(' / ')]]))

const get = async url => {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' }, signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response
}

const write = (folder, name, value) => {
  const lines = Array.isArray(value)
    ? `[\n${value.map(row => JSON.stringify(row)).join(',\n')}\n]\n`
    : `{\n${Object.entries(value).map(([key, row]) => `${JSON.stringify(key)}:${JSON.stringify(row)}`).join(',\n')}\n}\n`
  fs.writeFileSync(path.join(folder, `${name}.json`), lines)
}

const latest = async () => (await (await get(`https://api.github.com/repos/${REPO}/releases/latest`)).json()).tag_name

const download = async version => {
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
  return {
    affixes: mods.flatMap((lua, i) => readMods(lua, Object.values(MODS)[i], labels)),
    bases: Object.assign({}, ...bases.map(readBases)),
    runes: readRunes(runes),
    passives: readPassives(passives),
    totals: entries('pseudo').map(entry => entry.text).filter(label => /total|Movement/.test(label)),
    version: { pob: version, tree }
  }
}

const current = (folder = OUT) => {
  const file = path.join(folder, 'version.json')
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

const save = (result, folder = OUT) => {
  for (const [name, value] of Object.entries(result)) if (!Object.keys(value).length) throw new Error(`${name}: no data`)
  fs.mkdirSync(folder, { recursive: true })
  const partial = fs.mkdtempSync(path.join(folder, 'partial-'))
  try {
    for (const [name, value] of Object.entries(result)) write(partial, name, value)
    for (const name of [...Object.keys(result).filter(name => name !== 'version'), 'version']) fs.renameSync(path.join(partial, `${name}.json`), path.join(folder, `${name}.json`))
  } finally {
    fs.rmSync(partial, { recursive: true, force: true })
  }
}

const ready = async ({ folder = OUT, fetchData = async () => download(await latest()) } = {}) => {
  if (!current(folder)) save(await fetchData(), folder)
  return current(folder)
}

const load = name => JSON.parse(fs.readFileSync(path.join(OUT, `${name}.json`), 'utf8'))

const main = async args => {
  const version = args.find(arg => !arg.startsWith('--')) ?? await latest()
  const known = current()?.pob
  if (args.includes('--check')) return console.log(version === known ? `UP TO DATE: ${known}` : `TO UPDATE: ${known ?? 'none'} to ${version}`)
  save(await download(version))
  console.log(`WRITTEN: ${version}`)
}

module.exports = { parseLua, readBases, readMods, readRunes, readPassives, current, save, ready, load }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
