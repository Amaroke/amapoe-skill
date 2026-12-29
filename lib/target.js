const fs = require('node:fs')
const path = require('node:path')
const { extract } = require('./extract.js')
const { simulate, alerts } = require('./simulate.js')

const PROCESSES = 4
const NUMBER = /\d+(?:\.\d+)?/g
const PRIORITY_WEIGHT = 0.6

const normalize = line => line.toLowerCase().replace(/\ban additional\b/g, '1 additional').replace(/(\d additional [a-z]+?)s?\b/g, '$1')
const shape = line => normalize(line).replace(NUMBER, '#')
const size = line => {
  const numbers = (normalize(line).match(NUMBER) ?? ['1']).map(Number)
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length
}
const mean = list => list.reduce((sum, value) => sum + value, 0) / (list.length || 1)
const byValue = (a, b) => b.value - a.value

const matchLine = (line, affixes) => affixes
  .filter(affix => shape(affix) === shape(line))
  .map(affix => ({ affix, value: Math.min(size(affix) / size(line), 1) }))
  .sort(byValue)[0]

const matchAffix = (stat, affixes) => {
  const found = stat.split(' / ').map(line => matchLine(line, affixes))
  return found.every(Boolean) ? { affixes: found.map(({ affix }) => affix), value: mean(found.map(({ value }) => value)) } : undefined
}

const bestMatch = (stat, affixes) => [stat].flat().map(option => matchAffix(option, affixes)).filter(Boolean).sort(byValue)[0]

const take = (stat, left) => {
  const match = bestMatch(stat, left)
  for (const affix of match?.affixes ?? []) left.splice(left.indexOf(affix), 1)
  return match
}

const fill = ({ count, side, stats }, left) => {
  const taken = []
  while (taken.length < count) {
    const match = take(stats, left)
    if (!match) break
    taken.push([match.affixes.join(' / '), match.value])
  }
  return { count, side, taken }
}

const uniqueName = item => /^Rarity: (UNIQUE|RELIC)$/.test(item?.lines[0]) ? item.lines[1] : null

const scoreItem = (item, { unique, next, priorities = [], acceptable = [] }) => {
  const name = uniqueName(item)
  const left = [...(!item || (unique && unique !== name) ? [] : item.affixes)]
  const rolls = new Map(priorities
    .toSorted((a, b) => [a].flat().length - [b].flat().length)
    .map(stat => [stat, take(stat, left)?.value ?? 0]))
  const others = acceptable.map(group => fill(group, left))
  const open = others.reduce((sum, { count }) => sum + count, 0)
  const rest = others.flatMap(({ taken }) => taken).reduce((sum, [, value]) => sum + value, 0) / (open || 1)
  const weight = !open ? 1 : priorities.length ? PRIORITY_WEIGHT : 0
  const finished = Boolean(next) && next === name
  const main = priorities.length ? mean([...rolls.values()]) : Number(Boolean(unique) && unique === name)
  return { match: finished ? 1 : weight * main + (1 - weight) * rest, finished, priorities: priorities.map(stat => [[stat].flat().join(' or '), rolls.get(stat)]), others }
}

const family = slot => slot.match(/^(Ring|Charm|Jewel)/)?.[0] ?? slot
const place = item => item.node ? `Jewel ${item.node}` : item.slot

const assign = (wanted, items) => {
  const choices = wanted.map(([slot, target]) => [...items, null].map(item => {
    const scored = scoreItem(item, target)
    return { item, worth: scored.match + (!item ? 0 : place(item) === slot ? 1e-6 : 1e-9), pick: { slot, wornSlot: item ? place(item) : null, worn: item?.lines[1] ?? null, next: target.next, ...scored } }
  }))
  const known = new Map()
  const solve = (index, used) => {
    if (index === wanted.length) return { total: 0, chosen: [] }
    const key = `${index} ${used}`
    if (!known.has(key)) {
      const options = choices[index].flatMap((choice, i) => {
        if (choice.item && used & 1 << i) return []
        const { total, chosen } = solve(index + 1, choice.item ? used | 1 << i : used)
        return [{ total: total + choice.worth, chosen: [choice, ...chosen] }]
      })
      known.set(key, options.reduce((best, option) => option.total > best.total ? option : best))
    }
    return known.get(key)
  }
  const { chosen } = solve(0, 0)
  const free = wanted.map(([slot]) => slot).filter(slot => !chosen.some(({ pick }) => pick.wornSlot === slot))
  return {
    picks: chosen.map(({ pick }) => ({ ...pick, wornSlot: pick.wornSlot ?? (free.includes(pick.slot) ? free.splice(free.indexOf(pick.slot), 1)[0] : free.shift() ?? pick.slot) })),
    unused: items.filter(item => !chosen.some(choice => choice.item === item))
  }
}

const gemName = gem => gem.replace(/ \d+(\/\d+)?$/, '')
const supportsOf = (skills, skill) => skills.find(({ gems: [main] }) => gemName(main) === skill)?.gems.slice(1).map(gemName)

const compareGems = (skills, gems) => Object.entries(gems).map(([skill, wanted]) => {
  const found = supportsOf(skills, skill)
  const worn = found ?? []
  return { skill, ...(found ? {} : { absent: true }), add: wanted.filter(gem => !worn.includes(gem)), remove: worn.filter(gem => !wanted.includes(gem)) }
})

const compare = ({ items, skills }, { slots: wanted, rules = [], gems = {} }) => {
  const entries = Object.entries(wanted)
  const families = [...new Set(entries.map(([slot]) => family(slot)))]
  const groups = families.map(name => assign(entries.filter(([slot]) => family(slot) === name), items.filter(({ slot }) => family(slot) === name)))
  const slots = groups.flatMap(({ picks }) => picks)
  return {
    slots,
    undefined: items.filter(item => !families.includes(family(item.slot)) || groups.some(({ unused }) => unused.includes(item))).map(place),
    rules: rules.map(({ name, stats, slots, count }) => ({ name, count, have: items.filter(item => slots.includes(family(item.slot)) && bestMatch(stats, item.affixes)).length })),
    gems: compareGems(skills, gems)
  }
}

const equip = (changes, { slot, wornSlot }) => /^(Ring|Charm)/.test(slot) ? changes.map(change => change.slot === slot ? { ...change, slot: wornSlot } : change) : changes

const keepOldJewel = ({ slot, wornSlot, worn }, items) =>
  slot.startsWith('Jewel') && worn && wornSlot !== slot && items.some(item => place(item) === slot) ? [{ slot: wornSlot, from: slot }] : []

const remaining = (change, { skills, tree }) => {
  if (change.passives?.remove) {
    const allocated = tree.nodes.split(',')
    return { passives: { ...change.passives, remove: change.passives.remove.filter(node => allocated.includes(String(node))) } }
  }
  if (!change.skill) return change
  const worn = supportsOf(skills, change.skill) ?? []
  return { ...change, ...(change.remove && { remove: change.remove.filter(gem => worn.includes(gem)) }), ...(change.add && { add: change.add.filter(gem => !worn.includes(gem)) }) }
}

const gain = (after, before) => before ? after / before - 1 : 0

const NOTICEABLE = 0.001
const loses = ({ dps, ehp }) => dps < -NOTICEABLE || ehp < -NOTICEABLE

const rank = list => list.toSorted((a, b) => Boolean(a.error) - Boolean(b.error) || loses(a) - loses(b) || b.first - a.first || b.dps + b.ehp - a.dps - a.ehp)

const measure = async (character, target, { slots }, run = simulate) => {
  const minimums = target.simulation?.minimums
  const pieces = slots
    .filter(({ slot, finished }) => target.slots[slot].changes && !finished)
    .map(found => ({ found, changes: equip(target.slots[found.slot].changes, found).map(change => remaining(change, character)) }))
  const variants = [
    { name: 'all', changes: [...pieces.flatMap(({ changes }) => changes), ...(target.finish ?? []).map(change => remaining(change, character))] },
    ...pieces.map(({ found, changes }) => ({ name: found.slot, changes: [...keepOldJewel(found, character.items), ...changes] }))
  ]
  const size = Math.ceil(variants.length / PROCESSES)
  const groups = Array.from({ length: Math.ceil(variants.length / size) }, (_, i) => variants.slice(i * size, (i + 1) * size))
  const results = await Promise.all(groups.map(variants => run({ ...target.simulation, xml: character.xml, variants })))
  const [{ before }] = results
  const [all, ...single] = results.flatMap(({ variants }) => variants)
  const ranking = rank(single
    .map(({ name, after, error }) => error ? { slot: name, error } : { slot: name, dps: gain(after.TotalDPS, before.TotalDPS), ehp: gain(after.TotalEHP, before.TotalEHP), first: target.first ? after[target.first] - before[target.first] : 0, alerts: alerts(before, after, minimums) }))
  return { before, all: all.after, error: all.error, alerts: all.error ? [] : alerts(before, all.after, minimums), ranking }
}

const readHistory = file => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []

const remember = (file, entry) => {
  const history = readHistory(file)
  const same = history.find(({ date }) => date === entry.date)
  const past = history.filter(({ date }) => date !== entry.date)
  fs.writeFileSync(file, `${JSON.stringify([...past, { ...entry, ...(same?.advice && { advice: same.advice }) }], null, 1)}\n`)
  return past.at(-1)
}

const openAdvice = file => readHistory(file).flatMap(({ date, advice = [] }) => advice.filter(({ state }) => state === 'open').map(({ what }) => `${date}: ${what}`))

const percent = value => `${Math.round(value * 100)}%`
const signed = value => `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`

const goalLines = (goals = {}, before, all) => Object.entries(goals).map(([stat, goal]) => {
  const lost = (all ?? before)[`${stat}OverCap`]
  return `${(all ?? before)[stat] >= goal ? 'REACHED' : 'SHORT'} ${stat}: ${before[stat]} now, ${all ? `${all[stat]} finished, ` : ''}goal ${goal}${lost ? `, ${lost} lost above the cap` : ''}`
})

const RESISTS = ['FireResist', 'ColdResist', 'LightningResist', 'ChaosResist']
const summary = stats => `DPS ${Math.round(stats.TotalDPS)}, EHP ${Math.round(stats.TotalEHP)}, rarity ${stats.LootRarity}%, resistances ${RESISTS.map(stat => stats[stat]).join('/')}`

const report = (comparison, { before, all, error, alerts: broken, ranking }, { first, goals, last, advice = [] }) => [
  `NOW: ${summary(before)}`,
  ...(all ? [`FINISHED BUILD: ${summary(all)}`] : []),
  ...(last ? [`LAST TIME, ${last.date}: DPS ${last.dps}, EHP ${last.ehp}${last.rarity === undefined ? '' : `, rarity ${last.rarity}%`}`] : []),
  ...(before.TotalDPS ? [] : ['WARNING: no DPS measured for this skill, the ranking only counts EHP']),
  ...(error ? [`WARNING, finished build not simulated: ${error}`] : []),
  ...broken.map(alert => `WARNING, finished build: ${alert}`),
  '',
  ...(goals ? ['## Goals', ...goalLines(goals, before, all), ''] : []),
  '## Advice still open',
  ...advice,
  '',
  `## Slots, best finished piece first${first ? `: ${first}, then` : ':'} DPS and EHP, losses last`,
  ...[...comparison.slots].sort((a, b) => {
    const place = ({ slot }) => ranking.findIndex(found => found.slot === slot) + 1 || Infinity
    return place(a) - place(b) || a.match - b.match
  }).flatMap(({ slot, wornSlot, worn, next, finished, priorities, others }) => {
    const found = ranking.find(entry => entry.slot === slot)
    return [
      `${slot}, worn: ${worn ?? 'nothing'}${worn && wornSlot !== slot ? ` in ${wornSlot}` : ''}, ${finished ? 'finished' : !found ? 'gain not simulated' : found.error ? `ERROR: ${found.error}` : `${first ? `${first} ${found.first >= 0 ? '+' : ''}${found.first}, ` : ''}DPS ${signed(found.dps)}, EHP ${signed(found.ehp)}`}${next && !finished ? `, then ${next}` : ''}`,
      ...priorities.map(([stat, value]) => `  priority roll ${percent(value)}: ${stat}`),
      ...others.map(({ count, side, taken }) => `  ${side ?? 'other'} ${taken.length} of ${count}${taken.length ? `: ${taken.map(([affix, value]) => `${affix} (${percent(value)})`).join(', ')}` : ''}`),
      ...(found?.alerts ?? []).map(alert => `  WARNING: ${alert}`)
    ]
  }),
  '',
  '## Without a target',
  ...comparison.undefined,
  '',
  '## Rules',
  ...comparison.rules.map(({ name, have, count }) => `${have >= count ? 'OK' : 'MISSING'} ${name}: ${have} of ${count}`),
  '',
  '## Gems',
  ...comparison.gems.map(({ skill, absent, add, remove }) => `${skill}: ${absent ? 'not in the build' : add.length + remove.length ? [...(add.length ? [`add ${add.join(', ')}`] : []), ...(remove.length ? [`remove ${remove.join(', ')}`] : [])].join(', ') : 'OK'}`)
]

module.exports = { compare, measure, rank, remember, openAdvice, goalLines }

if (require.main === module) {
  const main = async ([build, file, option]) => {
    if (!build || !file) throw new Error('Usage: node lib/target.js <character.xml> <target.json> [--save]')
    if (!fs.existsSync(file)) throw new Error(`No target yet: ${file}`)
    const xml = fs.readFileSync(build, 'utf8')
    const target = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Object.keys(target.slots).length) throw new Error('No slot in the target yet')
    const character = extract(xml)
    const comparison = compare(character, target)
    const gains = await measure(character, target, comparison)
    const entry = { date: new Date().toLocaleDateString('sv'), dps: Math.round(gains.before.TotalDPS), ehp: Math.round(gains.before.TotalEHP), rarity: gains.before.LootRarity }
    const history = path.join(path.dirname(file), 'history.json')
    const advice = openAdvice(history)
    const last = option === '--save' ? remember(history, entry) : undefined
    console.log(report(comparison, gains, { first: target.first, goals: target.goals, last, advice }).join('\n'))
  }
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
