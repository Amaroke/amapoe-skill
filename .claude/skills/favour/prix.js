const BASE = 'https://poe.ninja/poe2/api/economy'
const LEAGUE = process.env.POE_LEAGUE || 'Conquerors of Wraeclast'
const EXCHANGE = ['Ritual', 'Idols', 'Currency']
const STASH = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels']

const parseFavour = text => {
  const [name, value] = text.split('=').map(part => part.trim())
  if (value === undefined) return { name, tribute: null }
  const tribute = Number(value)
  if (!(tribute > 0)) throw new Error(`Tribute invalide : ${text}`)
  return { name, tribute }
}

const readPrices = ({ core, lines, items = [] }) => {
  const names = Object.fromEntries(items.map(item => [item.id, item.name]))
  return lines.filter(line => line.primaryValue > 0).map(line => ({
    name: line.name || names[line.id] || line.id,
    base: line.baseType || '',
    chaos: line.primaryValue * core.rates.chaos,
    trend: (line.sparkline || line.sparkLine)?.totalChange ?? null,
    listings: line.listingCount ?? null,
    volume: line.volumePrimaryValue === undefined ? null : line.volumePrimaryValue * core.rates.chaos
  }))
}

const normalize = text => text.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

const rank = (favours, prices) => favours.map(({ name, tribute }) => {
  const wanted = normalize(name)
  const exact = prices.filter(price => normalize(`${price.name} ${price.base}`) === wanted)
  const matches = exact.length ? exact : prices.filter(price => normalize(price.name) === wanted)
  const [cheapest] = [...matches].sort((a, b) => a.chaos - b.chaos)
  if (!cheapest) return { name, tribute, chaos: null, perThousand: null, variants: 0 }
  return { ...cheapest, tribute, perThousand: tribute ? cheapest.chaos / tribute * 1000 : null, variants: matches.length }
}).sort((a, b) => (b.perThousand ?? -1) - (a.perThousand ?? -1) || (b.chaos ?? -1) - (a.chaos ?? -1))

const load = async (kind, type) => {
  const url = `${BASE}/${kind}/overview?league=${encodeURIComponent(LEAGUE)}&type=${type}`
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(`${type} : HTTP ${response.status}`)
  const prices = readPrices(await response.json())
  if (!prices.length) throw new Error(`${type} : aucun prix`)
  return prices
}

const main = async args => {
  if (!args.length) throw new Error('Usage : node prix.js "Omen of Whittling=4200" "Headhunter=15000"')
  const favours = args.map(parseFavour)
  const sources = [...EXCHANGE.map(type => ['exchange/current', type]), ...STASH.map(type => ['stash/current/item', type])]
  const results = await Promise.allSettled(sources.map(source => load(...source)))
  const failures = results.filter(result => result.status === 'rejected').map(result => result.reason.message)
  const prices = results.flatMap(result => result.value ?? [])
  const round = value => value === null ? null : Number(value.toPrecision(3))
  const rows = rank(favours, prices).map(row => ({
    objet: row.name,
    tribute: row.tribute,
    chaos: round(row.chaos),
    chaosPour1000Tribute: round(row.perThousand),
    tendance7j: row.trend ?? null,
    annonces: row.listings ?? null,
    volumeChaos: round(row.volume ?? null),
    variantes: row.variants
  }))
  console.log(JSON.stringify({ ligue: LEAGUE, sourcesEnErreur: failures, favours: rows }, null, 2))
}

module.exports = { parseFavour, readPrices, rank }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
