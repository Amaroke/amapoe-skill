const { readSettings } = require('./settings.js')

const API = 'https://poe.ninja/poe2/api/economy'
const LISTS = {
  'exchange/current/overview': ['Currency', 'Runes', 'SoulCores', 'Idols', 'UncutGems', 'LineageSupportGems', 'Essences', 'Delirium', 'Breach', 'Ritual', 'Abyss', 'Expedition', 'Fragments', 'Verisium'],
  'stash/current/item/overview': ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueCharms', 'UniqueJewels', 'UniqueFlasks', 'UniqueTablets', 'PrecursorTablets']
}
const FEW_LISTINGS = 10

const parseList = ({ core, lines, items = [] }) => {
  const names = new Map(items.map(({ id, name }) => [id, name]))
  return lines.map(({ id, name, baseType, variant, primaryValue, listingCount }) => ({
    name: name ?? names.get(id) ?? id,
    base: baseType,
    variant,
    listings: listingCount,
    divine: primaryValue,
    chaos: primaryValue * core.rates.chaos,
    exalted: primaryValue * core.rates.exalted
  }))
}

const readList = async (league, type) => {
  const route = Object.keys(LISTS).find(key => LISTS[key].includes(type))
  const response = await fetch(`${API}/${route}?${new URLSearchParams({ league, type })}`, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`No ${type} prices on poe.ninja, status ${response.status}`)
  return parseList(await response.json())
}

const round = value => Number(value.toPrecision(value < 100 ? 3 : 4))

const findPrice = (rows, wanted) => {
  const found = rows.filter(({ name }) => name.toLowerCase() === wanted.toLowerCase())
  return found.map(row => {
    const unit = ['divine', 'chaos'].find(currency => row[currency] >= 1) ?? 'exalted'
    const title = [row.name, row.base !== row.name && row.base, row.variant].filter(Boolean).join(', ')
    return `${title}: ${round(row[unit])} ${unit}${row.listings < FEW_LISTINGS ? `, only ${row.listings} listings` : ''}`
  }).join('\n') || `${wanted}: price not found`
}

module.exports = { parseList, readList, findPrice, FEW_LISTINGS }

if (require.main === module) {
  const main = async () => {
    const names = process.argv.slice(2)
    if (!names.length) throw new Error('Usage: node lib/prices.js "<item name>" [more names]')
    const league = readSettings().kalandra.leagueId
    const results = await Promise.allSettled(Object.values(LISTS).flat().map(type => readList(league, type)))
    const rows = results.flatMap(({ value }) => value ?? [])
    console.log([...names.map(name => findPrice(rows, name)), ...results.flatMap(({ reason }) => reason ? [reason.message] : [])].join('\n'))
  }
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
