const fs = require('node:fs')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')
const { compare, update } = require('./filtre.js')
const { MODS, analyse, currentMods } = require('./danger.js')

const ROOT = path.join(__dirname, '..', '..', '..')
const README = path.join(ROOT, 'README.md')
const REFERENCE = path.join(__dirname, 'reference.json')
const CLOSE_TRIES = 10
const SEARCH_LIMIT = 250

const readSearches = readme => {
  const found = [...readme.replace(/\r/g, '').matchAll(/^## \d+\. (.+)\n(?:(?!^## )[\s\S])*?^```text\n(.+)\n```/gm)]
  if (!found.length) throw new Error('Aucune recherche dans le README')
  return found.map(([, name, text]) => ({ name, text }))
}

const withDangers = (settings, readme) => {
  const chosen = currentMods(readme, MODS)
  const refs = list => list.map(({ ref }) => ({ ref }))
  return { ...settings, modsDangereux: refs(chosen), modsRelaches: refs(MODS.filter(mod => !chosen.includes(mod))) }
}

const sameMod = (a, b) => a.ref === b.ref && Boolean(a.negate) === Boolean(b.negate)

const apply = (current, settings, searches) => {
  const config = structuredClone(current)
  const widget = (type, title) => {
    const found = config.widgets.find(w => w.wmType === type && (!title || w.wmTitle === title))
    if (!found) throw new Error(`Widget absent : ${title || type}`)
    return found
  }
  Object.assign(config, structuredClone(settings.config))
  config.screenReading.key = settings.touchePrix
  for (const [type, values] of Object.entries(settings.widgets)) Object.assign(widget(type), structuredClone(values))

  const xp = widget('experience-tracker')
  xp.wmFlags = xp.wmFlags.filter(flag => flag !== 'menu::skip')

  const check = widget('item-check')
  check.hotkey = settings.toucheMods
  const release = mark => settings.modsRelaches.some(mod => sameMod(mark, mod)) && mark.decision.startsWith('d') ? { ...mark, decision: `-${mark.decision.slice(1)}` } : mark
  const marks = check.maps.selectedStats
    .filter(mark => !settings.marquesObsoletes.includes(mark.ref))
    .map(release)
    .filter(mark => /[^-]/.test(mark.decision))
  for (const mod of settings.modsDangereux) {
    const mark = marks.find(m => sameMod(m, mod))
    if (mark) mark.decision = `d${mark.decision.slice(1)}`
    else marks.push({ ...mod, decision: 'd--' })
  }
  check.maps.selectedStats = marks

  const rolling = widget('stash-search', 'Map rolling')
  const previous = rolling.entries
  const kept = previous.filter(entry => !settings.recherchesExemples.includes(entry.text) && !searches.some(s => s.name === entry.name))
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
      .map(name => `${kind} ${name} : ${!old.has(name) ? `ajoutée, ${now.get(name)}` : !now.has(name) ? 'retirée' : `${old.get(name)} vers ${now.get(name)}`}`)
  }
  const others = config => new Map(flatten({
    ...config,
    widgets: Object.fromEntries(config.widgets.map((widget, i) => [`${i}:${widget.wmType}`, widget === find(config, 'stash-search') ? { ...widget, entries: null } : widget === find(config, 'item-check') ? { ...widget, maps: { ...widget.maps, selectedStats: null } } : widget]))
  }))
  const [old, now] = [others(before), others(after)]
  return [
    ...list('recherche', config => find(config, 'stash-search').entries, 'name', 'text'),
    ...list('marque', config => find(config, 'item-check').maps.selectedStats, 'ref', 'decision'),
    ...[...new Set([...old.keys(), ...now.keys()])].filter(key => old.get(key) !== now.get(key))
      .map(key => `${key.replace(/^widgets\.\d+:/, '')} : ${JSON.stringify(old.get(key)) ?? 'absent'} vers ${JSON.stringify(now.get(key)) ?? 'absent'}`)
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
  if (app.running()) throw new Error('Kalandra tourne encore, rien n a change')
}

const danger = async (settings, checkOnly) => {
  const before = fs.readFileSync(README, 'utf8')
  const saved = fs.existsSync(REFERENCE) ? JSON.parse(fs.readFileSync(REFERENCE, 'utf8')) : null
  const { readme, changed, reference, lines } = await analyse(before, settings, saved)
  const tooLong = readSearches(readme).find(({ text }) => text.length > SEARCH_LIMIT)
  if (tooLong) throw new Error(`Recherche ${tooLong.name} trop longue`)
  console.log(`DANGER : ${changed ? checkOnly ? 'A CHANGER' : 'APPLIQUE' : 'A JOUR'}\n${lines.join('\n')}`)
  if (changed && !checkOnly) fs.writeFileSync(README, readme)
  if (reference !== saved && !checkOnly) fs.writeFileSync(REFERENCE, `${JSON.stringify(reference, null, 2)}\n`)
  return readme
}

const kalandra = async (reglages, readme, checkOnly, custom) => {
  const file = custom || path.join(process.env.APPDATA, 'kalandra', 'apt-data', 'config.json')
  if (!fs.existsSync(file)) throw new Error('Config absente : installe Kalandra et lance-le une fois avec le jeu')
  const settings = withDangers(reglages, readme)
  const searches = readSearches(readme)
  const compute = () => {
    const before = JSON.parse(fs.readFileSync(file, 'utf8'))
    const after = apply(before, settings, searches)
    return { after, diff: changes(before, after), lines: explain(before, after) }
  }

  const { diff, lines } = compute()
  if (!diff.length) return console.log('KALANDRA : A JOUR')
  console.log(`KALANDRA : A CHANGER\n${(lines.length ? lines : diff).join('\n')}`)
  if (checkOnly) return

  if (!custom && running()) {
    await close()
    console.log('KALANDRA FERME')
    await sleep(1500)
  }

  const backup = path.join(path.dirname(file), `config-avant-poe-config-${Date.now()}.json`)
  fs.copyFileSync(file, backup)
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(compute().after, null, 2))
  fs.renameSync(`${file}.tmp`, file)
  console.log(`KALANDRA : APPLIQUE, sauvegarde : ${backup}`)

  const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Kalandra', 'Kalandra.exe')
  if (!custom && fs.existsSync(exe)) {
    spawn(exe, [], { detached: true, stdio: 'ignore' }).unref()
    console.log('KALANDRA RELANCE')
  }
}

const main = async args => {
  const settings = require('./reglages.json')
  const checkOnly = args.includes('--verifier')
  const custom = args.find(arg => !arg.startsWith('--'))
  const attempt = async (name, action) => {
    try {
      await action()
    } catch (error) {
      console.error(`${name} : ${error.message}`)
      process.exitCode = 1
    }
  }
  if (args.includes('--differences')) {
    await attempt(settings.filtre.nom, async () => console.log((await compare({ settings: settings.filtre })).join('\n') || 'AUCUNE DIFFERENCE'))
    return
  }
  let readme = fs.readFileSync(README, 'utf8')
  if (!custom) await attempt('DANGER, mods inchangés', async () => {
    readme = await danger(settings.danger, checkOnly)
  })
  await attempt('KALANDRA', () => kalandra(settings, readme, checkOnly, custom))
  if (custom) return
  const { nom } = settings.filtre
  await attempt(nom, async () => {
    const { etat, lignes } = await update({ copyDir: path.join(ROOT, 'filtres'), settings: settings.filtre, checkOnly })
    console.log([`${nom} : ${etat}`, ...lignes].join('\n'))
  })
}

module.exports = { readSearches, withDangers, apply, changes, explain, close }

if (require.main === module) main(process.argv.slice(2))
