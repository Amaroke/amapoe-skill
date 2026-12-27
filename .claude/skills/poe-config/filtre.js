const fs = require('node:fs')
const path = require('node:path')

const REPO = 'NeverSinkDev/NeverSink-Filter-for-PoE2'
const NAMES = ['0-SOFT', '1-REGULAR', '2-SEMI-STRICT', '3-STRICT', '4-VERY-STRICT', '5-UBER-STRICT', '6-UBER-PLUS-STRICT']
const GAME = path.join(process.env.USERPROFILE || '', 'Documents', 'My Games', 'Path of Exile 2')
const STYLE = /^\t(Set|Play|Minimap)/
const HIDDEN_CURRENCY = /^\tClass .*"(Stackable Currency|Incubators|Omen)"/

const parse = text => {
  const parts = []
  let block = null
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const head = line.match(/^(#?)(Show|Hide)\b(.*)$/)
    if (head) {
      const tag = head[3].match(/\$type->(\S+) \$tier->(\S+)/)
      block = { off: head[1] === '#', state: head[2], rest: head[3], type: tag?.[1] ?? '', tier: tag?.[2] ?? '', lines: [] }
      parts.push(block)
    } else if (block && line.startsWith(block.off ? '#\t' : '\t')) {
      block.lines.push(block.off ? line.slice(1) : line)
    } else {
      block = null
      parts.push(line)
    }
  }
  return parts
}

const print = parts => parts.flatMap(part => {
  if (typeof part === 'string') return [part]
  const mark = part.off ? '#' : ''
  return [`${mark}${part.state}${part.rest}`, ...part.lines.map(line => mark + line)]
}).join('\n')

const isCurrency = block => /^currency(->|$)/.test(block.type)

const GREATER_RUNE = /^"Greater .*\bRune\b/

const basesOf = block => block.lines.find(line => line.startsWith('\tBaseType == '))?.match(/"[^"]+"/g) ?? []

const namesOf = block => block.lines.find(line => /^\tBaseType (== )?"/.test(line))?.match(/"[^"]+"/g) ?? []

const withBases = (block, bases) => ({ ...block, lines: block.lines.map(line => line.startsWith('\tBaseType == ') ? `\tBaseType == ${bases.join(' ')}` : line) })

const isShown = part => part.lines && !part.off && part.state === 'Show'

const withVolume = (block, volume) => ({ ...block, lines: block.lines.map(line => line.replace(/^(\tPlayAlertSound \S+) \d+$/, `$1 ${volume}`)) })

const hasSound = part => part.lines.some(line => line.startsWith('\tPlayAlertSound '))

const setTierVolume = (parts, tier, volume) => {
  const matches = part => isShown(part) && part.tier === tier && /^(currency|specialcurrency|sockets->general)(->|$)/.test(part.type) && hasSound(part)
  if (!parts.some(matches)) throw new Error(`Format NeverSink inattendu : aucun son au palier ${tier}`)
  return parts.map(part => matches(part) ? withVolume(part, volume) : part)
}

const changeBase = (parts, base, matches, change, error) => {
  const quoted = `"${base}"`
  const selected = part => isShown(part) && basesOf(part).includes(quoted) && matches(part)
  if (!parts.some(selected)) throw new Error(`Format NeverSink inattendu : ${error} ${base}`)
  return parts.flatMap(part => {
    if (!selected(part)) return [part]
    const others = basesOf(part).filter(other => other !== quoted)
    return [change(withBases(part, [quoted])), ...(others.length ? ['', withBases(part, others)] : [])]
  })
}

const setVolume = (parts, base, volume) => changeBase(parts, base, hasSound, block => withVolume(block, volume), 'aucun son pour')

const hideBase = (parts, base) => changeBase(parts, base, isCurrency, block => ({ ...block, state: 'Hide', lines: block.lines.filter(line => !/^\t(Play|Minimap)/.test(line)) }), 'aucune règle currency pour')

const build = (texts, goldMinimum, { paliers = {}, volumes = {}, masques = [], affiches: { types = [], bases: wanted = [], volume: shownVolume } = {} } = {}) => {
  const source = texts[6].replace(/\r/g, '')
  const parts = parse(source.slice(Math.max(source.search(/^#=/m), 0)))
  const lower = [5, 4, 3, 2, 1, 0].filter(level => texts[level]).map(level => parse(texts[level]).filter(part => part.lines))
  const styleOf = ({ type, tier }) => {
    for (const blocks of lower) {
      const shown = blocks.find(block => !block.off && block.state === 'Show' && block.type === type && block.tier === tier)
      if (shown) return shown.lines.filter(line => STYLE.test(line))
    }
    throw new Error(`Aucun style NeverSink pour ${type} ${tier}`)
  }
  const show = block => ({ ...block, off: false, state: 'Show', lines: [...block.lines.filter(line => !STYLE.test(line)), ...styleOf(block)] })

  const showQuiet = block => shownVolume === undefined ? show(block) : withVolume(show(block), shownVolume)
  const hasType = (part, type) => part.lines && (part.type === type || part.type.startsWith(`${type}->`))
  for (const type of types) if (!parts.some(part => hasType(part, type))) throw new Error(`Format NeverSink inattendu : type ${type} introuvable`)
  for (const base of wanted) if (!parts.some(part => part.lines && basesOf(part).includes(`"${base}"`))) throw new Error(`Format NeverSink inattendu : base ${base} introuvable`)

  let currencies = 0
  let golds = 0
  let runes = 0
  const result = parts.flatMap(part => {
    if (!part.lines) return [part]
    if (part.type === 'gold' && part.tier === 'stack1') {
      const shown = show(part)
      const lines = shown.lines.map(line => line.replace(/^\tStackSize >= \d+$/, `\tStackSize >= ${goldMinimum}`))
      if (lines.includes(`\tStackSize >= ${goldMinimum}`)) golds++
      return [{ ...shown, lines }]
    }
    if (part.off || part.state !== 'Hide') return [part]
    if (types.some(type => hasType(part, type))) return part.tier === 'exhide' ? [] : [showQuiet(part)]
    if (part.type === 'uniques') {
      const [shown, others] = [true, false].map(state => basesOf(part).filter(base => wanted.includes(base.slice(1, -1)) === state))
      if (shown.length) return [showQuiet(withBases(part, shown)), ...(others.length ? ['', withBases(part, others)] : [])]
    }
    if (part.type === 'sockets->general') {
      const bases = basesOf(part)
      const greater = bases.filter(base => GREATER_RUNE.test(base))
      if (!greater.length) return [part]
      const others = bases.filter(base => !GREATER_RUNE.test(base))
      const hidden = others.length ? [withBases(part, others)] : []
      if (part.tier === 'exhide') return hidden
      runes++
      return [withBases(show(part), greater), ...(hidden.length ? ['', ...hidden] : [])]
    }
    if (!isCurrency(part)) return [part]
    if (part.tier === 'exhide') return []
    currencies++
    return [show(part)]
  })
  if (golds !== 1) throw new Error('Format NeverSink inattendu : règle gold introuvable')
  if (!currencies) throw new Error('Format NeverSink inattendu : aucune règle currency')
  if (!runes) throw new Error('Format NeverSink inattendu : aucune Greater Rune cachée')
  const hidden = result.find(part => part.lines && !part.off && part.state === 'Hide' && part.lines.some(line => HIDDEN_CURRENCY.test(line)))
  if (hidden) throw new Error(`Format NeverSink inattendu : currency encore cachée par ${hidden.type} ${hidden.tier}`)
  const tiered = Object.entries(paliers).reduce((all, [tier, volume]) => setTierVolume(all, tier, volume), result)
  const tuned = Object.entries(volumes).reduce((all, [base, volume]) => setVolume(all, base, volume), tiered)
  return print(masques.reduce(hideBase, tuned))
}

const soundOf = block => {
  const volume = block.lines.map(line => line.match(/^\tPlayAlertSound \S+ (\d+)$/)?.[1]).find(Boolean)
  return Number(volume ?? 0)
}

const describe = text => new Map(parse(text)
  .filter(part => part.lines && !part.off && part.tier !== 'exhide')
  .flatMap(part => {
    const stack = part.lines.find(line => line.startsWith('\tStackSize '))?.trim()
    const tag = `${part.type} ${part.tier}`
    const rule = [tag, stack].filter(Boolean).join(', ')
    return namesOf(part).map(base => [`${rule} : ${base}`, { tag, stack, rule, base: base.slice(1, -1), shown: part.state === 'Show', volume: soundOf(part) }])
  }))

const differences = (source, text) => {
  const [before, after] = [source, text].map(describe)
  const groups = new Map()
  const add = (group, base) => groups.set(group, [...(groups.get(group) ?? []), base])
  const only = (rules, others) => [...rules].filter(([key, { shown }]) => shown && !others.has(key))
  const added = only(after, before)
  const moved = new Set()
  for (const [key, old] of only(before, after)) {
    const next = added.find(([other, { base }]) => base === old.base && !moved.has(other))
    if (!next) continue
    const [other, now] = next
    moved.add(key).add(other)
    const volume = old.volume === now.volume ? '' : ` volume ${old.volume} vers ${now.volume}`
    if (old.tag === now.tag) add(`SEUIL ${old.stack ?? 'aucun'} vers ${now.stack ?? 'aucun'}${volume}, ${old.tag}`, old.base)
    else add(`DEPLACE${volume}, ${old.rule} vers ${now.rule}`, old.base)
  }
  for (const key of new Set([...after.keys(), ...before.keys()])) {
    if (moved.has(key)) continue
    const { rule, base } = after.get(key) ?? before.get(key)
    const [old, now] = [before, after].map(rules => rules.get(key) ?? { shown: false, volume: 0 })
    const label = old.shown && !now.shown ? 'MASQUE'
      : !old.shown && now.shown ? `AFFICHE ${now.volume ? `volume ${now.volume}` : 'muet'}`
        : now.shown && old.volume !== now.volume ? `VOLUME ${old.volume} vers ${now.volume}` : null
    if (label) add(`${label}, ${rule}`, base)
  }
  const order = ['MASQUE', 'AFFICHE', 'VOLUME', 'SEUIL', 'DEPLACE']
  const rank = group => order.findIndex(word => group.startsWith(word))
  return [...groups].sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1)).map(([group, bases]) => `${group} : ${bases.join(', ')}`)
}

const newest = (local, github) => local && local.date > github.date ? local : github

const readLocal = dir => {
  const folder = path.join(dir, 'OnlineFilters')
  if (!fs.existsSync(folder)) return {}
  const found = {}
  for (const file of fs.readdirSync(folder)) {
    const text = fs.readFileSync(path.join(folder, file), 'utf8')
    const level = text.match(/^# TYPE:\s+(\d)-/m)?.[1]
    const date = new Date(text.match(/^#lastUpdate:(\S+)/m)?.[1] ?? NaN)
    if (!text.includes("NeverSink's Indepth Loot Filter") || !level || Number.isNaN(date.getTime())) continue
    if (!found[level] || date > found[level].date) found[level] = { text, date }
  }
  return found
}

const get = async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) }).catch(error => {
    throw new Error(`GitHub injoignable : ${error.message}`)
  })
  if (!response.ok) throw new Error(`GitHub injoignable : erreur ${response.status}`)
  return response
}

const readGithub = async () => {
  const [{ sha, commit }] = await (await get(`https://api.github.com/repos/${REPO}/commits?per_page=1`)).json()
  const date = new Date(commit.committer.date)
  return Object.fromEntries(await Promise.all(NAMES.map(async (name, level) => {
    const file = encodeURIComponent(`NeverSink's filter 2 - ${name}.filter`)
    const text = await (await get(`https://raw.githubusercontent.com/${REPO}/${sha}/${file}`)).text()
    return [level, { text, date }]
  })))
}

const readTexts = async (dir, remote) => {
  if (!fs.existsSync(dir)) throw new Error('Dossier du jeu absent : lance Path of Exile 2 une fois')
  const github = await remote()
  const local = readLocal(dir)
  return Object.fromEntries(Object.entries(github).map(([level, copy]) => [level, newest(local[level], copy).text]))
}

const compare = async ({ dir = GAME, settings, remote = readGithub }) => {
  const texts = await readTexts(dir, remote)
  return differences(texts[6], build(texts, settings.goldMinimum, settings))
}

const update = async ({ dir = GAME, copyDir, settings, checkOnly = false, remote = readGithub }) => {
  const texts = await readTexts(dir, remote)
  const text = build(texts, settings.goldMinimum, settings)
  const stale = [dir, copyDir].filter(Boolean)
    .map(folder => path.join(folder, `${settings.nom}.filter`))
    .filter(file => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text)
  if (!stale.length) return { etat: 'A JOUR', lignes: [] }
  const current = path.join(dir, `${settings.nom}.filter`)
  const lignes = fs.existsSync(current) ? differences(fs.readFileSync(current, 'utf8'), text) : ['nouveau filtre']
  if (checkOnly) return { etat: 'A CHANGER', lignes }
  for (const file of stale) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(`${file}.tmp`, text)
    fs.renameSync(`${file}.tmp`, file)
  }
  return { etat: 'APPLIQUE', lignes }
}

module.exports = { build, compare, differences, newest, readLocal, update }
