const BONUSES = { rarity: 'rarity', itemRarity: 'm rarity', monsterRarity: 'r rarity', packSize: 'k size', monsterEffectiveness: 'iveness' }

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

module.exports = { bigBonus, juicyPieces }
