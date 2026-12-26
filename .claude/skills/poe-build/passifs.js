const fs = require('node:fs')
const path = require('node:path')

const tree = JSON.parse(fs.readFileSync(path.join(__dirname, 'arbre.json'), 'utf8'))
const [mine, reference] = process.argv.slice(2).map(list => list.split(',').filter(Boolean))

const describe = id => {
  if (!tree[id]) throw new Error(`Passif inconnu : ${id}, arbre.json est à régénérer`)
  const [name, type, stats] = tree[id]
  return `${id} ${name} [${type}] ${stats}`
}
const without = (list, other) => list.filter(id => !other.includes(id)).map(describe)
const important = mine.filter(id => tree[id] && tree[id][1] !== 'mineur').map(describe)

console.log(['## Joueur seulement', ...without(mine, reference), '', '## Référence seulement', ...without(reference, mine), '', '## Notables, keystones, joyaux et ascendance du joueur', ...important].join('\n'))
