const { waystones } = require('./mods.json')

const GAME_DATA = 'https://raw.githubusercontent.com/Captain-VII/poe2-waystone-analyzer-v3/main/data/game-data.json'
const SEVERE = ['reflect', 'strong']
const NOT_PHYSICAL = ['extra-elemental-damage', 'elemental-penetration', 'lowered-max-resistances']
const ITEM_TEXT = 'item class: waystones rarity: normal magic rare waystone (tier 15) item rarity: pack size: monster rarity: monster effectiveness: waystone drop chance: revives available: item level: corrupted can be used in a map device, allowing you to enter a map. waystones can only be used once.'
const BONUSES = { itemRarity: 'm rarity', monsterRarity: 'r rarity', packSize: 'k size', monsterEffectiveness: 'iveness', waystoneDropChance: 'p chance' }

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

const chooseTrash = (gameData, stats, { add = [], keep = [] } = {}) => {
  if (!gameData.dangerPatterns?.length) throw new Error('No danger list in the Waystone Analyzer data')
  const hit = type => stats[`${type}MaximumHitTaken`]
  const others = ['Fire', 'Cold', 'Lightning', 'Chaos'].map(hit)
  if (![hit('Physical'), ...others].every(Number.isFinite)) throw new Error('A maximum hit is missing from the character')
  const mods = waystones.map(text => ({ mod: labelOf(text), text }))
  const unknown = [...add, ...keep].find(name => !mods.some(({ mod }) => mod === name))
  if (unknown) throw new Error(`Unknown waystone mod: ${unknown}`)

  const physicalFirst = hit('Physical') < Math.min(...others)
  const trash = []
  const kept = []
  for (const { mod, text } of mods) {
    const line = text.split('\n')[0]
    const dangers = gameData.dangerPatterns.filter(({ pattern }) => new RegExp(pattern, 'i').test(line))
    const severe = dangers.filter(({ severity }) => SEVERE.includes(severity))
    const noRecovery = dangers.some(({ id }) => id === 'reduced-recovery') && /life/i.test(line) && stats.LifeRegenRecovery <= 0
    const discard = reason => trash.push({ mod, piece: pieceFor(text), reason })
    if (add.includes(mod)) discard('your choice')
    else if (keep.includes(mod)) severe.length && kept.push({ mod, reason: 'your choice' })
    else if (noRecovery) discard('your life regeneration is negative')
    else if (severe.length && physicalFirst && severe.every(({ id }) => NOT_PHYSICAL.includes(id))) kept.push({ mod, reason: 'physical hits kill you first' })
    else if (severe.length) discard(severe[0].label)
  }
  return { trash, kept }
}

const bigBonus = ({ scoring }) => Object.entries(BONUSES).map(([stat, piece]) => {
  const minimum = scoring?.dominantLegendaryOverride?.[stat] ?? scoring?.statReferences?.[stat] / 2
  const tens = Math.round(minimum / 10)
  if (!(tens >= 1 && tens <= 9)) throw new Error(`Unusable ${stat} ceiling in the Waystone Analyzer data`)
  return `${piece}: \\+([${tens}-9].|1..)%`
}).join('|')

const readGameData = async () => {
  const response = await fetch(GAME_DATA, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Waystone Analyzer data not found, status ${response.status}`)
  const data = await response.json()
  if (data.schema !== 1) throw new Error(`Unknown Waystone Analyzer data format: ${data.schema}`)
  return data
}

module.exports = { chooseTrash, bigBonus, pieceFor, readGameData }
