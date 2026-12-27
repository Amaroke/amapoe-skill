const { load, ready } = require('../../../lib/data.js')

let tree

const describe = id => {
  if (!tree[id]) throw new Error(`Unknown passive: ${id}`)
  const [name, type, stats] = tree[id]
  return `${id} ${name} [${type}] ${stats}`
}
const without = (list, other) => list.filter(id => !other.includes(id)).map(describe)

const main = args => {
  const [mine, reference] = args.map(list => list.split(',').filter(Boolean))
  if (!mine?.length) throw new Error('Usage: node passives.js <your passives> [reference passives]')
  mine.forEach(describe)
  return [
    ...(reference ? ['## Yours only', ...without(mine, reference), '', '## Reference only', ...without(reference, mine), ''] : []),
    '## Your notables, keystones, jewel sockets and ascendancy',
    ...mine.filter(id => tree[id][1] !== 'minor').map(describe)
  ]
}

ready().then(() => {
  tree = load('passives')
  console.log(main(process.argv.slice(2)).join('\n'))
}).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
