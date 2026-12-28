const fs = require('node:fs')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')

const CLOSE_TRIES = 10
const RENAMED = { Playable: 'Good' }
const REMOVED = ['Tablets To Exalt or Corrupt', 'Other Tablets']
const SELL = /^Sell \d+$/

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
  const refs = settings.trash.map(({ mod }) => mod)
  const marks = check.maps.selectedStats
    .map(mark => ({ ...mark, decision: (!mark.negate && refs.includes(mark.ref) ? 'd' : mark.decision[0].replace('d', '-')) + mark.decision.slice(1) }))
    .filter(({ decision }) => /[^-]/.test(decision))
  const missing = refs.filter(ref => !marks.some(mark => mark.ref === ref && !mark.negate))
  check.maps.selectedStats = [...marks, ...missing.map(ref => ({ ref, decision: 'd--' }))]

  const rolling = widget('stash-search', 'Map rolling')
  const previous = rolling.entries.map(entry => searches.some(s => s.name === RENAMED[entry.name]) ? { ...entry, name: RENAMED[entry.name] } : entry)
  const selling = searches.some(({ name }) => SELL.test(name))
  const kept = previous.filter(entry => !REMOVED.includes(entry.name) && !(selling && SELL.test(entry.name)) && !searches.some(s => s.name === entry.name))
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
      const backup = path.join(path.dirname(file), `config-before-poe-${Date.now()}.json`)
      fs.copyFileSync(file, backup)
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(compute().after, null, 2))
      fs.renameSync(`${file}.tmp`, file)
      const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Kalandra', 'Kalandra.exe')
      if (!custom && fs.existsSync(exe)) spawn(exe, [], { detached: true, stdio: 'ignore' }).unref()
      return [`backup: ${backup}`]
    }
  }
}

module.exports = { apply, changes, explain, close, planKalandra }
