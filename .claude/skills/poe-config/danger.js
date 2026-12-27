const { readCharacter } = require('../../../lib/poe-ninja.js')
const { simulate } = require('../../../lib/simulate.js')
const { readBuilds } = require('../../../lib/builds.js')
const { stale, build } = require('./peers.js')
const { pools, mods: MODS } = require('./mods.json')

const TYPES = { Physical: 'physical', Fire: 'fire', Cold: 'cold', Lightning: 'lightning', Chaos: 'chaos' }
const ELEMENTS = ['Fire', 'Cold', 'Lightning']
const SLOTS = 3
const BASE_CRIT = 30
const ARMOUR_RATIO = 10
const SAME_GAIN = 0.95

const total = (mods, name) => mods.reduce((sum, { effect }) => sum + (effect[name] ?? 0), 0)

const maxHit = ({ types }, type, mods, { crit = BASE_CRIT } = {}) => {
  const multiplier = (1 + total(mods, 'damage') / 100) * (1 + (crit + total(mods, 'crit')) / 100) * (1 + total(mods, 'taken') / 100)
  const parts = { [type]: 1 }
  for (const { effect } of mods) for (const [extra, value] of Object.entries(effect.extra ?? {})) parts[extra] = (parts[extra] ?? 0) + value / 100
  const armourLeft = 1 - total(mods, 'armour') / 100

  const damages = Object.entries(parts).flatMap(([from, part]) => Object.entries(types[from].split)
    .filter(([, percent]) => percent > 0)
    .map(([to, percent]) => {
      const target = types[to]
      const elemental = ELEMENTS.includes(to)
      const lowered = to === 'Physical' ? target.resistance : Math.min(target.resistanceMax - total(mods, 'resistanceMax'), target.resistance - (elemental ? total(mods, 'resistance') : 0))
      const resistance = elemental && lowered > 0 ? Math.max(lowered - total(mods, 'penetration'), 0) : lowered
      return { ...target, resistance, armour: target.armour * armourLeft, share: part * percent / 100 * multiplier }
    }))
  const lost = hit => damages.reduce((sum, { life, armour, reduction, reductionMax, resistance, multiplier, flat, share }) => {
    const raw = hit * share
    const reduced = Math.min(reductionMax / 100, armour / (armour + ARMOUR_RATIO * raw) + reduction / 100)
    return sum + (raw * (1 - resistance / 100) * (1 - reduced) + flat) * multiplier / life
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
    const expected = defenses.types[type].maxHit
    const found = maxHit(defenses, type, [], { crit: 0 })
    if (Math.abs(found / expected - 1) > 0.03) throw new Error(`Wrong ${type} maximum hit: ${found} instead of ${expected} in Path of Building`)
  }
}

const combinations = (list, size) => size === 0 ? [[]] : list.flatMap((item, i) => combinations(list.slice(i + 1), size - 1).map(rest => [item, ...rest]))
const largest = list => combinations(list, Math.min(SLOTS, list.length))

const worstHits = (defenses, mods) => {
  const pairs = largest(mods.filter(({ kind }) => kind === 'prefix')).flatMap(prefixes => largest(mods.filter(({ kind }) => kind === 'suffix')).map(suffixes => [...prefixes, ...suffixes]))
  return Object.fromEntries(Object.keys(TYPES).map(type => [type, Math.min(...pairs.map(pair => maxHit(defenses, type, pair)))]))
}

const choose = (defenses, mods, { ignored, current, reference }) => {
  for (const wanted of ignored) if (!mods.some(({ name }) => name === wanted)) throw new Error(`Unknown mod: ${wanted}`)
  const candidates = mods.filter(({ name }) => !ignored.includes(name))
  const rate = chosen => {
    const hits = worstHits(defenses, candidates.filter(mod => !chosen.includes(mod)))
    const worst = Math.min(...Object.values(hits))
    const ratios = Object.keys(TYPES).map(type => hits[type] / reference[type])
    return { chosen, worst, floor: Math.min(1, worst / defenses.bossHit), relative: Math.min(...ratios), sum: ratios.reduce((a, b) => a + b, 0) }
  }
  const late = latest(normalHits(defenses), reference)
  const limit = rate(candidates).floor
  let best
  for (let size = 0; size <= candidates.length; size++) {
    best = combinations(candidates, size).map(rate).sort((a, b) => b.floor - a.floor || b.relative - a.relative || b.sum - a.sum)[0]
    if (best.floor >= limit) break
  }
  const safe = best.floor === 1
  const known = candidates.filter(mod => current.includes(mod))
  if (known.length === current.length && known.length === best.chosen.length) {
    const same = rate(known)
    if (same.floor >= best.floor && same.relative >= best.relative * SAME_GAIN) return { ...same, late, safe }
  }
  return { ...best, late, safe }
}

const count = (n, k) => k === 0 ? 1 : count(n - 1, k - 1) * n / k
const kept = (pools, chosen) => Math.round(100 * Object.entries(pools)
  .reduce((share, [pool, size]) => share * count(size - chosen.filter(({ kind }) => kind === pool).length, SLOTS) / count(size, SLOTS), 1))

const describe = (defenses, current, choice, { characters, hits }) => {
  const own = normalHits(defenses)
  const line = (state, mod) => {
    const after = Object.fromEntries(Object.keys(TYPES).map(type => [type, maxHit(defenses, type, [mod])]))
    const type = latest(after, own)
    const effects = [...new Set([choice.late, type])].map(hit => `${TYPES[hit]} ${own[hit]} to ${after[hit]}`)
    return `${state}: ${mod.name}, maximum hit ${effects.join(', ')}`
  }
  const boss = Math.round(defenses.bossHit)
  return [
    ...choice.chosen.map(mod => line(current.includes(mod) ? 'kept' : 'added', mod)),
    ...current.filter(mod => !choice.chosen.includes(mod)).map(mod => line('removed', mod)),
    `against ${characters} close builds: ${Object.entries(TYPES).map(([type, name]) => `${name} ${own[type]} for ${Math.round(hits[type])} (${Math.round(100 * own[type] / hits[type])}%)`).join(', ')}`,
    `weakest type: ${TYPES[choice.late]}`,
    choice.safe ? `worst hit survived ${choice.worst} for a map boss critical hit of ${boss}` : `IMPOSSIBLE: even without these mods, the worst hit survived is ${choice.worst} for a map boss critical hit of ${boss}`,
    `6-mod waystones kept: about ${kept(pools, choice.chosen)}%`
  ]
}

const findMods = names => names.map(wanted => {
  const found = MODS.find(({ name }) => name === wanted)
  if (!found) throw new Error(`Unknown mod: ${wanted}`)
  return found
})

const characterName = link => decodeURIComponent(new URL(link).pathname.split('/').pop())

const readDefenses = async link => {
  const { xml, build: { level }, stats } = await readCharacter(link)
  const { defenses } = await simulate({ xml, defenses: true })
  check(defenses)
  return { defenses, level, dps: stats.TotalDPS }
}

const findReference = async (saved, { character, builds }, { level, dps }) => {
  if (!stale(saved, { level, builds }, Date.now())) return { reference: saved }
  try {
    return { reference: await build(await readBuilds(builds, level), { name: characterName(character), level, dps, builds }, async ({ url }) => normalHits((await readDefenses(url)).defenses), Date.now()) }
  } catch (error) {
    if (!saved) throw error
    return { reference: saved, warning: `reference of ${saved.date} kept: ${error.message}` }
  }
}

const analyse = async (settings, { discarded = [], reference: saved = null } = {}) => {
  const current = findMods(discarded)
  const own = await readDefenses(settings.character)
  const { reference, warning } = await findReference(saved, settings, own)
  const choice = choose(own.defenses, MODS, { ignored: settings.ignored, current, reference: reference.hits })
  return {
    chosen: choice.chosen,
    changed: choice.chosen.length !== current.length || choice.chosen.some(mod => !current.includes(mod)),
    reference,
    lines: [...describe(own.defenses, current, choice, reference), ...(warning ? [warning] : [])]
  }
}

module.exports = { MODS, maxHit, normalHits, check, choose, kept, findMods, characterName, describe, analyse }
