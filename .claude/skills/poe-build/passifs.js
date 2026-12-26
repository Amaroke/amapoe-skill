const tree = require('./donnees/passifs.json')

const describe = id => {
  if (!tree[id]) throw new Error(`Passif inconnu : ${id}, lancer donnees.js`)
  const [name, type, stats] = tree[id]
  return `${id} ${name} [${type}] ${stats}`
}
const without = (list, other) => list.filter(id => !other.includes(id)).map(describe)

const main = args => {
  const [mine, reference] = args.map(list => list.split(',').filter(Boolean))
  if (!mine?.length) throw new Error('Usage : node passifs.js <passifs du joueur> [passifs de la référence]')
  mine.forEach(describe)
  return [
    ...(reference ? ['## Joueur seulement', ...without(mine, reference), '', '## Référence seulement', ...without(reference, mine), ''] : []),
    '## Notables, keystones, joyaux et ascendance du joueur',
    ...mine.filter(id => tree[id][1] !== 'mineur').map(describe)
  ]
}

try {
  console.log(main(process.argv.slice(2)).join('\n'))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
