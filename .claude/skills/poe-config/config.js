const fs = require('node:fs')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')
const { createHash } = require('node:crypto')
const { compare, prepare } = require('./filter.js')
const { MODS, analyse, characterName, findMods } = require('./danger.js')
const { render, readSearches } = require('./searches.js')

const ROOT = path.join(__dirname, '..', '..', '..')
const LOCAL = path.join(ROOT, 'settings.local.json')
const CLOSE_TRIES = 10

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const merge = (base, local) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(local)])]
  .map(key => [key, isObject(base[key]) && isObject(local[key]) ? merge(base[key], local[key]) : key in local ? local[key] : base[key]]))

const withDangers = (settings, chosen) => {
  const refs = list => list.map(({ ref }) => ({ ref }))
  return { ...settings, dangerous: refs(chosen), released: refs(MODS.filter(mod => !chosen.includes(mod))) }
}

const sameMod = (a, b) => a.ref === b.ref && Boolean(a.negate) === Boolean(b.negate)

const apply = (current, settings, searches) => {
  const config = structuredClone(current)
  const widget = (type, title) => {
    const found = config.widgets.find(w => w.wmType === type && (!title || w.wmTitle === title))
    if (!found) throw new Error(`Missing widget: ${title || type}`)
    return found
  }
  Object.assign(config, structuredClone(settings.kalandra))
  config.screenReading.key = settings.priceKey
  for (const [type, values] of Object.entries(settings.widgets)) Object.assign(widget(type), structuredClone(values))

  const xp = widget('experience-tracker')
  xp.wmFlags = xp.wmFlags.filter(flag => flag !== 'menu::skip')

  const check = widget('item-check')
  check.hotkey = settings.modsKey
  const release = mark => settings.released.some(mod => sameMod(mark, mod)) && mark.decision.startsWith('d') ? { ...mark, decision: `-${mark.decision.slice(1)}` } : mark
  const marks = check.maps.selectedStats
    .map(release)
    .filter(mark => /[^-]/.test(mark.decision))
  for (const mod of settings.dangerous) {
    const mark = marks.find(m => sameMod(m, mod))
    if (mark) mark.decision = `d${mark.decision.slice(1)}`
    else marks.push({ ...mod, decision: 'd--' })
  }
  check.maps.selectedStats = marks

  const rolling = widget('stash-search', 'Map rolling')
  const previous = rolling.entries
  const kept = previous.filter(entry => !searches.some(s => s.name === entry.name))
  const ours = searches.map(({ name, text }) => ({ name, text, hotkey: previous.find(entry => entry.name === name)?.hotkey ?? null }))
  rolling.entries = [...ours, ...kept].map((entry, i) => ({ ...entry, id: i + 1 }))
  return config
}

const flatten = (value, prefix = '') => value !== null && typeof value === 'object'
  ? Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key))
  : [[prefix, value]]

const changes = (before, after) => {
  const a = new Map(flatten(before))
  const b = new Map(flatten(after))
  return [...new Set([...a.keys(), ...b.keys()])].filter(key => a.get(key) !== b.get(key))
}

const explain = (before, after) => {
  const find = (config, type) => config.widgets.find(({ wmType, wmTitle }) => wmType === type && (type !== 'stash-search' || wmTitle === 'Map rolling'))
  const list = (kind, items, key, value) => {
    const [old, now] = [before, after].map(config => new Map(items(config).map(item => [item[key], item[value]])))
    return [...new Set([...now.keys(), ...old.keys()])].filter(name => old.get(name) !== now.get(name))
      .map(name => `${kind} ${name}: ${!old.has(name) ? `added, ${now.get(name)}` : !now.has(name) ? 'removed' : `${old.get(name)} to ${now.get(name)}`}`)
  }
  const others = config => new Map(flatten({
    ...config,
    widgets: Object.fromEntries(config.widgets.map((widget, i) => [`${i}:${widget.wmType}`, widget === find(config, 'stash-search') ? { ...widget, entries: null } : widget === find(config, 'item-check') ? { ...widget, maps: { ...widget.maps, selectedStats: null } } : widget]))
  }))
  const [old, now] = [others(before), others(after)]
  return [
    ...list('search', config => find(config, 'stash-search').entries, 'name', 'text'),
    ...list('mark', config => find(config, 'item-check').maps.selectedStats, 'ref', 'decision'),
    ...[...new Set([...old.keys(), ...now.keys()])].filter(key => old.get(key) !== now.get(key))
      .map(key => `${key.replace(/^widgets\.\d+:/, '')}: ${JSON.stringify(old.get(key)) ?? 'missing'} to ${JSON.stringify(now.get(key)) ?? 'missing'}`)
  ]
}

const running = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Kalandra.exe', '/NH'], { encoding: 'utf8' }).includes('Kalandra.exe')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const kill = force => {
  try {
    execFileSync('taskkill', ['/IM', 'Kalandra.exe', ...(force ? ['/T', '/F'] : [])], { stdio: 'ignore' })
  } catch {}
}

const close = async (app = { running, kill, sleep }) => {
  for (const force of [false, true]) {
    if (!app.running()) return
    app.kill(force)
    for (let i = 0; i < CLOSE_TRIES && app.running(); i++) await app.sleep(500)
  }
  if (app.running()) throw new Error('Kalandra is still running, nothing was changed')
}

const planId = sections => createHash('sha256').update(JSON.stringify(sections.map(({ name, status, lines, digest }) => [name, status, lines, digest]))).digest('hex').slice(0, 8)

const report = sections => sections.map(({ name, status, lines }) => [`${name}: ${status}`, ...lines].join('\n')).join('\n\n')

const applyPlan = async (sections, id) => {
  if (id !== planId(sections)) throw new Error('The changes are not the ones that were approved, nothing was applied')
  const done = []
  for (const section of sections) {
    if (section.status !== 'TO CHANGE') continue
    try {
      done.push({ name: section.name, status: 'APPLIED', lines: await section.write() ?? [] })
    } catch (error) {
      done.push({ name: section.name, status: 'ERROR', lines: [error.message] })
    }
  }
  return done
}

const attempt = async (name, action) => {
  try {
    return await action()
  } catch (error) {
    return { name, status: 'ERROR', lines: [error.message] }
  }
}

const writeFile = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(`${file}.tmp`, text)
  fs.renameSync(`${file}.tmp`, file)
}

const planDangers = async (settings, folder) => {
  const file = path.join(folder, 'waystones.json')
  const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  const known = saved ? findMods(saved.discarded) : null
  const save = (discarded, reference) => writeFile(file, `${JSON.stringify({ discarded, reference }, null, 2)}\n`)
  const section = await attempt('DANGEROUS MODS', async () => {
    const { chosen, changed, reference, lines } = await analyse(settings, saved ?? undefined)
    if (saved && reference !== saved.reference) save(saved.discarded, reference)
    return {
      name: 'DANGEROUS MODS',
      status: changed || !saved ? 'TO CHANGE' : 'UP TO DATE',
      lines,
      chosen,
      write: () => save(chosen.map(({ name }) => name), reference)
    }
  })
  return { section, chosen: section.chosen ?? known }
}

const planSearches = (text, file) => {
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
  const before = new Map(old === null ? [] : readSearches(old).map(({ name, text }) => [name, text]))
  return {
    name: 'SEARCHES',
    status: old === text ? 'UP TO DATE' : 'TO CHANGE',
    lines: readSearches(text).filter(({ name, text }) => before.get(name) !== text).map(({ name, text }) => `${name}: ${text}`),
    write: () => writeFile(file, text)
  }
}

const planKalandra = (settings, searches, custom) => {
  const file = custom || path.join(process.env.APPDATA, 'kalandra', 'apt-data', 'config.json')
  if (!fs.existsSync(file)) throw new Error('No Kalandra config: install Kalandra and start it once with the game')
  const compute = () => {
    const before = JSON.parse(fs.readFileSync(file, 'utf8'))
    const after = apply(before, settings, searches)
    return { after, diff: changes(before, after), lines: explain(before, after) }
  }
  const { diff, lines } = compute()
  return {
    name: 'KALANDRA',
    status: diff.length ? 'TO CHANGE' : 'UP TO DATE',
    lines: lines.length ? lines : diff,
    write: async () => {
      if (!custom && running()) {
        await close()
        await sleep(1500)
      }
      const backup = path.join(path.dirname(file), `config-before-poe-config-${Date.now()}.json`)
      fs.copyFileSync(file, backup)
      writeFile(file, JSON.stringify(compute().after, null, 2))
      const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Kalandra', 'Kalandra.exe')
      if (!custom && fs.existsSync(exe)) spawn(exe, [], { detached: true, stdio: 'ignore' }).unref()
      return [`backup: ${backup}`]
    }
  }
}

const planFilter = async settings => {
  const { status, lines, text, write } = await prepare({ settings })
  return { name: settings.name, status, lines, digest: createHash('sha256').update(text).digest('hex'), write: () => { write() } }
}

const makePlan = async (settings, custom) => {
  const folder = path.join(ROOT, 'characters', characterName(settings.danger.character))
  const [{ section, chosen }, filter] = await Promise.all([
    planDangers(settings.danger, folder),
    attempt(settings.filter.name, () => planFilter(settings.filter))
  ])
  if (!chosen) return [section, filter]
  const text = render(fs.readFileSync(path.join(__dirname, 'searches.md'), 'utf8'), chosen)
  return [
    section,
    await attempt('SEARCHES', () => planSearches(text, path.join(folder, 'searches.md'))),
    await attempt('KALANDRA', () => planKalandra(withDangers(settings, chosen), readSearches(text), custom)),
    filter
  ]
}

const main = async args => {
  if (!fs.existsSync(LOCAL)) throw new Error('Copy settings.local.example.json to settings.local.json and fill it in')
  const settings = merge(require('./settings.json'), JSON.parse(fs.readFileSync(LOCAL, 'utf8')))
  if (args.includes('--differences')) return console.log((await compare({ settings: settings.filter })).join('\n') || 'NO DIFFERENCE')

  const plan = await makePlan(settings, args.find(arg => arg.startsWith('--kalandra='))?.slice('--kalandra='.length))
  const id = args.includes('--apply') ? args[args.indexOf('--apply') + 1] : null
  if (id) {
    const done = await applyPlan(plan, id)
    console.log(report(done) || 'NOTHING TO APPLY')
    if (done.some(({ status }) => status === 'ERROR')) process.exitCode = 1
    return
  }
  console.log(report(plan))
  if (plan.some(({ status }) => status === 'TO CHANGE')) console.log(`\nPLAN ${planId(plan)}`)
  if (plan.some(({ status }) => status === 'ERROR')) process.exitCode = 1
}

module.exports = { merge, withDangers, apply, changes, explain, close, planId, applyPlan, planDangers, planSearches, planKalandra }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
