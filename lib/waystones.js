const { waystones } = require('./mods.json')

const ITEM_TEXT = 'item class: waystones rarity: normal magic rare waystone (tier 15) item rarity: pack size: monster rarity: monster effectiveness: waystone drop chance: revives available: item level: corrupted can be used in a map device, allowing you to enter a map. waystones can only be used once.'
const BONUSES = { rarity: 'rarity', itemRarity: 'm rarity', monsterRarity: 'r rarity', packSize: 'k size', monsterEffectiveness: 'iveness' }

const USUAL_RATIO = { Fire: 3, Cold: 3, Lightning: 3, Chaos: 2 }
const MARGIN = 1.25

const labelOf = text => text.split('\n')[0].replace(/[+-]?\d+/g, '#')

const pieceFor = text => {
  const others = [...waystones.filter(other => other !== text).map(other => other.toLowerCase()), ITEM_TEXT]
  const runs = text.split('\n')[0].toLowerCase().split(/[^a-z ]/).flatMap(part => {
    const words = part.trim().split(/ +/)
    return words.flatMap((_, start) => words.slice(start).map((_, count) => words.slice(start, start + count + 1).join(' ')))
  })
  const [piece] = runs.filter(run => run.length >= 6 && !others.some(other => other.includes(run))).sort((a, b) => a.length - b.length)
  if (!piece) throw new Error(`No search piece for the waystone mod: ${text}`)
  return piece
}

const ratingOf = ({ danger, against }, { weak, noRegeneration }) => {
  if (['elemental', 'chaos'].includes(against) && weak.physical) return { danger: danger - 2, change: 'physical defence is your weakest' }
  if (weak[against]) return { danger: Math.min(danger + 1, 5), change: `your ${against} defence is weak` }
  if (against === 'recovery' && noRegeneration) return { danger: danger + 1, change: 'no life regeneration' }
  return { danger }
}

const weakDefences = (physical, elemental, chaos) => ({
  physical: Math.min(...elemental, chaos) > physical * MARGIN,
  elemental: physical > Math.min(...elemental) * MARGIN,
  chaos: physical > chaos * MARGIN
})

const chooseTrash = (stats, { ratings, discardFrom, pairFrom, add = [], keep = [] }) => {
  const hit = type => stats[`${type}MaximumHitTaken`]
  const others = Object.entries(USUAL_RATIO).map(([type, ratio]) => hit(type) / ratio)
  if (![hit('Physical'), ...others].every(Number.isFinite)) throw new Error('A maximum hit is missing from the character')
  const mods = waystones.map(text => ({ mod: labelOf(text), text }))
  const unknown = [...Object.keys(ratings), ...add, ...keep].find(name => !mods.some(({ mod }) => mod === name))
  if (unknown) throw new Error(`Unknown waystone mod: ${unknown}`)

  const chaos = others.pop()
  const character = { weak: weakDefences(hit('Physical'), others, chaos), noRegeneration: stats.LifeRegenRecovery <= 0 }
  const trash = []
  const risky = []
  const kept = []
  const scores = []
  for (const { mod, text } of mods) {
    if (!ratings[mod]) throw new Error(`No danger rating for the waystone mod: ${mod}`)
    const { danger, change } = ratingOf(ratings[mod], character)
    scores.push({ mod, danger, change })
    const reason = `danger ${danger} of 5${change ? `, ${change}` : ''}`
    if (add.includes(mod)) trash.push({ mod, piece: pieceFor(text), reason: 'your choice' })
    else if (keep.includes(mod)) danger >= discardFrom && kept.push({ mod, reason: 'your choice' })
    else if (danger >= discardFrom) trash.push({ mod, piece: pieceFor(text), reason })
    else {
      if (danger >= pairFrom) risky.push({ mod, piece: pieceFor(text) })
      if (ratings[mod].danger >= discardFrom) kept.push({ mod, reason })
    }
  }
  return { trash, risky, kept, scores: scores.sort((a, b) => b.danger - a.danger) }
}

const pairClauses = risky => {
  if (risky.length < 2) return [{ clauses: [''], missed: [] }]
  return risky.map((_, i) => risky.length - i).map(count => {
    const groups = [...Map.groupBy(risky, mod => Math.floor(risky.indexOf(mod) * count / risky.length)).values()]
    const missed = groups.flatMap(group => group.flatMap(({ mod }, i) => group.slice(i + 1).map(other => [mod, other.mod])))
    const clauses = count === 1 ? [''] : groups.map(group => risky.filter(mod => !group.includes(mod)).map(({ piece }) => piece).join('|'))
    return { clauses, missed }
  })
}

const bigBonus = ({ itemRarity, monsterRarity, ...others }) => {
  const rarities = itemRarity === monsterRarity ? { rarity: itemRarity } : { itemRarity, monsterRarity }
  const minimums = Object.entries({ ...rarities, ...others }).filter(([, minimum]) => minimum !== undefined)
  const groups = Map.groupBy(minimums, ([, minimum]) => minimum)
  return [...groups].map(([minimum, stats]) => {
    const pieces = stats.map(([stat]) => {
      if (!BONUSES[stat]) throw new Error(`Unknown waystone bonus: ${stat}`)
      return BONUSES[stat]
    })
    const tens = minimum / 10
    if (!Number.isInteger(tens) || tens < 1 || tens > 19) throw new Error(`The ${stats[0][0]} minimum must be a multiple of 10 from 10 to 190`)
    return `${pieces.length > 1 ? `(${pieces.join('|')})` : pieces[0]}: \\+${tens < 10 ? `([${tens}-9].|1..)` : `1[${tens - 10}-9].`}%`
  }).join('|')
}

const juicyPieces = ({ alone, together, ...others }) => {
  const [unknown] = Object.keys(others)
  if (unknown) throw new Error(`waystones.juicy.${unknown} must be in alone or together`)
  const rarities = ({ itemRarity, monsterRarity }) => ({ itemRarity, monsterRarity })
  const monsters = ({ packSize, monsterEffectiveness }) => ({ packSize, monsterEffectiveness })
  return {
    juicyRarity: bigBonus({ ...rarities(together), ...monsters(alone) }),
    juicyMonsters: bigBonus({ ...rarities(alone), ...monsters(together) })
  }
}

module.exports = { chooseTrash, bigBonus, juicyPieces, labelOf, pairClauses, pieceFor }
