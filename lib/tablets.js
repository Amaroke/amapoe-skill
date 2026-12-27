const { FEW_LISTINGS, readList } = require('./prices.js')

const chooseTablets = ({ types, uniques }, { minimumChaos, mods }) => {
  const enough = ({ listings }) => listings >= FEW_LISTINGS
  const best = new Map()
  for (const { name, chaos } of types.filter(enough)) best.set(name, Math.max(chaos, best.get(name) ?? 0))
  if (!best.size) throw new Error('No tablet price on poe.ninja')

  const good = name => best.get(name) >= minimumChaos
  const modsOf = name => mods[name.replace(' Tablet', '')] ?? {}
  const richUniques = uniques.filter(row => enough(row) && row.chaos >= minimumChaos)
  const cheap = [...best.keys()].filter(name => !good(name))
  const pieces = [
    ...[...best.keys()].filter(good).map(name => name.toLowerCase().replace(/ablet$/, '')),
    ...richUniques.map(({ name }) => name.toLowerCase().slice(0, 8).trim()),
    ...Object.values(mods.Any ?? {}),
    ...cheap.flatMap(name => Object.values(modsOf(name)))
  ]
  const verdict = name => good(name) ? ', good' : Object.keys(modsOf(name)).length ? `, good with ${Object.keys(modsOf(name)).join(', ')}` : ''
  const lines = [
    ...[...best].map(([name, chaos]) => ({ name, chaos, end: verdict(name) })),
    ...uniques.filter(enough).map(row => ({ ...row, end: richUniques.includes(row) ? ', good' : '' }))
  ].sort((a, b) => b.chaos - a.chaos || a.name.localeCompare(b.name))
    .map(({ name, chaos, end }) => `${name}: ${Number(chaos.toFixed(1))} chaos${end}`)
  return { pieces, lines }
}

const readTablets = async league => {
  const [types, uniques] = await Promise.all(['PrecursorTablets', 'UniqueTablets'].map(type => readList(league, type)))
  return { types, uniques }
}

module.exports = { chooseTablets, readTablets }
