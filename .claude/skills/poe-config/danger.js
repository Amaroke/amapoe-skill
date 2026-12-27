const { readCharacter } = require('../poe-build/navigateur.js')
const { simulate } = require('../poe-build/simuler.js')
const { readBuilds } = require('../poe-build/proches.js')
const { stale, build } = require('./reference.js')
const { places, mods: MODS } = require('./mods.json')

const TYPES = { Physical: 'physique', Fire: 'feu', Cold: 'froid', Lightning: 'foudre', Chaos: 'chaos' }
const ELEMENTS = ['Fire', 'Cold', 'Lightning']
const SLOTS = 3
const BASE_CRIT = 30
const ARMOUR_RATIO = 10
const SAME_GAIN = 0.95

const total = (mods, name) => mods.reduce((sum, { effet }) => sum + (effet[name] ?? 0), 0)

const maxHit = ({ types }, type, mods, { critique = BASE_CRIT } = {}) => {
  const multiplier = (1 + total(mods, 'degats') / 100) * (1 + (critique + total(mods, 'critique')) / 100) * (1 + total(mods, 'subis') / 100)
  const parts = { [type]: 1 }
  for (const { effet } of mods) for (const [extra, value] of Object.entries(effet.extra ?? {})) parts[extra] = (parts[extra] ?? 0) + value / 100
  const armourLeft = 1 - total(mods, 'armure') / 100

  const damages = Object.entries(parts).flatMap(([from, part]) => Object.entries(types[from].partage)
    .filter(([, percent]) => percent > 0)
    .map(([to, percent]) => {
      const target = types[to]
      const elemental = ELEMENTS.includes(to)
      const lowered = to === 'Physical' ? target.resistance : Math.min(target.resistanceMax - total(mods, 'resistanceMax'), target.resistance - (elemental ? total(mods, 'resistance') : 0))
      const resistance = elemental && lowered > 0 ? Math.max(lowered - total(mods, 'penetration'), 0) : lowered
      return { ...target, resistance, armure: target.armure * armourLeft, share: part * percent / 100 * multiplier }
    }))
  const lost = hit => damages.reduce((sum, { vie, armure, reduction, reductionMax, resistance, facteur, fixe, share }) => {
    const raw = hit * share
    const reduced = Math.min(reductionMax / 100, armure / (armure + ARMOUR_RATIO * raw) + reduction / 100)
    return sum + (raw * (1 - resistance / 100) * (1 - reduced) + fixe) * facteur / vie
  }, 0)

  let [low, high] = [0, 1e7]
  for (let i = 0; i < 45; i++) {
    const middle = (low + high) / 2
    if (lost(middle) > 1) high = middle
    else low = middle
  }
  return Math.round(low)
}

const normalHits = defenses => Object.fromEntries(Object.keys(TYPES).map(type => [type, maxHit(defenses, type, [])]))

const latest = (hits, reference) => Object.keys(TYPES).sort((a, b) => hits[a] / reference[a] - hits[b] / reference[b])[0]

const check = defenses => {
  for (const type of Object.keys(TYPES)) {
    const expected = defenses.types[type].coupMax
    const found = maxHit(defenses, type, [], { critique: 0 })
    if (Math.abs(found / expected - 1) > 0.03) throw new Error(`Calcul du coup maximum ${type} faux : ${found} au lieu de ${expected} dans Path of Building`)
  }
}

const combinations = (list, size) => size === 0 ? [[]] : list.flatMap((item, i) => combinations(list.slice(i + 1), size - 1).map(rest => [item, ...rest]))
const largest = list => combinations(list, Math.min(SLOTS, list.length))

const worstHits = (defenses, mods) => {
  const pairs = largest(mods.filter(({ genre }) => genre === 'prefixe')).flatMap(prefixes => largest(mods.filter(({ genre }) => genre === 'suffixe')).map(suffixes => [...prefixes, ...suffixes]))
  return Object.fromEntries(Object.keys(TYPES).map(type => [type, Math.min(...pairs.map(pair => maxHit(defenses, type, pair)))]))
}

const choose = (defenses, mods, { modsMax, ignores, current, reference }) => {
  for (const name of ignores) if (!mods.some(({ nom }) => nom === name)) throw new Error(`Mod inconnu : ${name}`)
  const candidates = mods.filter(({ nom }) => !ignores.includes(nom))
  const rate = chosen => {
    const hits = worstHits(defenses, candidates.filter(mod => !chosen.includes(mod)))
    const worst = Math.min(...Object.values(hits))
    const ratios = Object.keys(TYPES).map(type => hits[type] / reference[type])
    return { chosen, worst, floor: Math.min(1, worst / defenses.coupBoss), relative: Math.min(...ratios), sum: ratios.reduce((a, b) => a + b, 0) }
  }
  const late = latest(normalHits(defenses), reference)
  let best
  for (let size = 1; size <= Math.min(modsMax, candidates.length); size++) {
    best = combinations(candidates, size).map(rate).sort((a, b) => b.floor - a.floor || b.relative - a.relative || b.sum - a.sum)[0]
    if (best.floor === 1) break
  }
  const known = candidates.filter(mod => current.includes(mod))
  if (known.length === current.length && known.length === best.chosen.length) {
    const same = rate(known)
    if (same.floor >= best.floor * SAME_GAIN && same.relative >= best.relative * SAME_GAIN) return { ...same, late }
  }
  return { ...best, late }
}

const count = (n, k) => k === 0 ? 1 : count(n - 1, k - 1) * n / k
const kept = (places, chosen) => Math.round(100 * Object.entries(places)
  .reduce((share, [kind, size]) => share * count(size - chosen.filter(({ genre }) => genre === kind).length, SLOTS) / count(size, SLOTS), 1))

const SECTION = /(### Mods dangereux\n\n\| Morceau \| Mod visé \|\n\| --- \| --- \|\n)((?:\|.*\n)+)/
const currentMods = (readme, mods) => {
  const rows = readme.replace(/\r/g, '').match(SECTION)?.[2]
  if (!rows) throw new Error('Section Mods dangereux illisible dans le README')
  return [...rows.matchAll(/^\| `(.+?)` \|/gm)].map(([, motif]) => {
    const found = mods.find(mod => mod.motif === motif)
    if (!found) throw new Error(`Mods dangereux : morceau inconnu dans le README : ${motif}`)
    return found
  })
}

const updateReadme = (readme, mods, next) => {
  const text = readme.replace(/\r/g, '')
  const current = currentMods(text, mods)
  const searched = text.split('\n').map(line => {
    const [from, to] = [current, next].map(list => list.map(({ motif }) => motif).join(line.startsWith('|') ? '\\|' : '|'))
    return ['"', '!', '|'].reduce((result, before) => result.replaceAll(`${before}${from}"`, `${before}${to}"`), line)
  }).join('\n')
  if (searched === text && current.some(mod => !next.includes(mod))) throw new Error('Recherches du README sans les mods dangereux attendus')
  const changed = searched.replace(SECTION, (_, head) => `${head}${next.map(({ nom, motif }) => `| \`${motif}\` | ${nom} |\n`).join('')}`)
  return readme.includes('\r\n') ? changed.replace(/\n/g, '\r\n') : changed
}

const describe = (defenses, current, choice, { persos, coups }) => {
  const own = normalHits(defenses)
  const line = (state, mod) => {
    const after = Object.fromEntries(Object.keys(TYPES).map(type => [type, maxHit(defenses, type, [mod])]))
    const type = latest(after, own)
    const effects = [...new Set([choice.late, type])].map(hit => `${TYPES[hit]} ${own[hit]} vers ${after[hit]}`)
    return `${state} : ${mod.nom}, coup maximum ${effects.join(', ')}`
  }
  return [
    ...choice.chosen.map(mod => line(current.includes(mod) ? 'gardé' : 'ajouté', mod)),
    ...current.filter(mod => !choice.chosen.includes(mod)).map(mod => line('retiré', mod)),
    `face à ${persos} builds proches : ${Object.entries(TYPES).map(([type, name]) => `${name} ${own[type]} pour ${Math.round(coups[type])} (${Math.round(100 * own[type] / coups[type])} %)`).join(', ')}`,
    `type le plus en retard : ${TYPES[choice.late]}`,
    `pire coup tenu ${choice.worst} pour un boss de map à ${Math.round(defenses.coupBoss)}`,
    `waystones à 6 mods gardées : environ ${kept(places, choice.chosen)} %`
  ]
}

const readDefenses = async link => {
  const { xml, build: { level }, stats } = await readCharacter(link)
  const { defenses } = await simulate({ xml, defenses: true })
  check(defenses)
  return { defenses, level, dps: stats.TotalDPS }
}

const findReference = async (saved, { perso, builds }, { level, dps }) => {
  if (!stale(saved, { level, builds }, Date.now())) return { reference: saved }
  const name = decodeURIComponent(new URL(perso).pathname.split('/').pop())
  try {
    return { reference: await build(await readBuilds(builds, level), { name, level, dps, builds }, async ({ url }) => normalHits((await readDefenses(url)).defenses), Date.now()) }
  } catch (error) {
    if (!saved) throw error
    return { reference: saved, warning: `référence du ${saved.date} gardée : ${error.message}` }
  }
}

const analyse = async (readme, settings, saved) => {
  const { modsMax, ignores, perso } = settings
  const current = currentMods(readme, MODS)
  const own = await readDefenses(perso)
  const { reference, warning } = await findReference(saved, settings, own)
  const choice = choose(own.defenses, MODS, { modsMax, ignores, current, reference: reference.coups })
  const same = choice.chosen.length === current.length && choice.chosen.every(mod => current.includes(mod))
  return {
    readme: same ? readme : updateReadme(readme, MODS, choice.chosen),
    changed: !same,
    reference,
    lines: [...describe(own.defenses, current, choice, reference), ...(warning ? [warning] : [])]
  }
}

module.exports = { MODS, maxHit, normalHits, check, choose, kept, currentMods, updateReadme, describe, analyse }
