const { LIMIT } = require('./searches.js')

const SHORTEST = 5
const INTERFACE = 'item class: stackable currency augment omen rarity: currency normal magic rare unique stack size: item level: requires: level quality: sockets: corrupted shift click to unstack. right click this item then left click an item to apply it. can be used in a personal map device.'
const LISTS = ['Currency', 'Runes', 'SoulCores', 'Idols', 'UncutGems', 'LineageSupportGems', 'Essences', 'Delirium', 'Breach', 'Ritual', 'Abyss', 'Expedition', 'Fragments', 'Verisium', 'UniqueTablets']

const escape = piece => piece.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')

const fragments = (sold, others) => {
  const found = new Map()
  for (const name of sold)
    for (let start = 0; start < name.length; start++)
      for (let end = start + SHORTEST; (!start || name[start - 1] === ' ') && end <= name.length; end++) {
        const piece = name.slice(start, end)
        if (piece !== piece.trim() || found.has(piece) || others.includes(piece)) continue
        found.set(piece, sold.filter(other => other.includes(piece)))
      }
  return found
}

const choosePieces = (sold, others, texts) => {
  const found = fragments(sold, others)
  const left = new Set(sold)
  const pieces = []
  while (left.size) {
    let best
    let worth = 0
    for (const [piece, names] of found) {
      const value = names.filter(name => left.has(name)).length / (escape(piece).length + 1)
      if (value > worth) [best, worth] = [piece, value]
    }
    if (!best) break
    if (!texts.includes(best)) {
      pieces.push({ piece: best, names: found.get(best) })
      for (const name of found.get(best)) left.delete(name)
    }
    found.delete(best)
  }
  return { pieces, missed: left }
}

const pack = pieces => {
  const groups = []
  for (const piece of pieces) {
    const last = groups.at(-1)
    if (last && [...last, piece].join('|').length + 2 <= LIMIT) last.push(piece)
    else groups.push([piece])
  }
  return groups.map((group, i) => ({ name: `Sell ${i + 1}`, text: `"${group.toSorted().join('|')}"` }))
}

const sellSearches = (rows, { minimum, keep, lists }, texts = []) => {
  const wrong = lists?.find(list => !LISTS.includes(list))
  if (wrong) throw new Error(`Unknown category to sell: ${wrong}`)
  if (!rows.length) throw new Error('No price to choose what to sell')
  const names = new Map(rows.map(({ name }) => [name.toLowerCase(), name]))
  const kept = keep.map(name => name.toLowerCase())
  const prices = new Map()
  for (const { name, chaos, type } of rows) {
    const key = name.toLowerCase()
    if (chaos >= minimum && !kept.includes(key) && (!lists || lists.includes(type))) prices.set(key, Math.max(chaos, prices.get(key) ?? 0))
  }
  const sold = [...prices.keys()]
  const others = [...names.keys()].filter(name => !prices.has(name)).join('\n')
  const seen = [INTERFACE, ...texts.filter(({ name }) => !prices.has(name?.toLowerCase())).map(({ text }) => text)].join('\n').toLowerCase()
  const { pieces, missed } = choosePieces(sold, others, seen)
  const mentioned = [...missed].filter(name => !others.includes(name))
  for (const name of mentioned) {
    pieces.push({ piece: name, names: [name] })
    missed.delete(name)
  }
  const worth = ({ names }) => Math.max(...names.map(name => prices.get(name)))
  return {
    searches: pack(pieces.sort((a, b) => worth(b) - worth(a)).map(({ piece }) => escape(piece))),
    sold: sold.length,
    missed: [...missed].map(name => names.get(name)),
    mentioned: mentioned.map(name => names.get(name)),
    unknown: keep.filter(name => !names.has(name.toLowerCase()))
  }
}

module.exports = { LISTS, sellSearches }
