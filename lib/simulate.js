const fs = require('node:fs')
const path = require('node:path')
const { runLua } = require('./pob.js')

const RESISTS = ['FireResist', 'ColdResist', 'LightningResist', 'ChaosResist']

const ENEMIES = ['None', 'Boss', 'Pinnacle']
const NOTICEABLE = 0.001

const alerts = (before, after, minimums = {}) => [
  ...['Str', 'Dex', 'Int'].filter(stat => after[stat] < after[`Req${stat}`]).map(stat => `${stat} ${after[stat]} below the required ${after[`Req${stat}`]}`),
  ...Object.entries(minimums).filter(([stat, minimum]) => after[stat] < minimum).map(([stat, minimum]) => `${stat} ${after[stat]} below the minimum ${minimum}`),
  ...RESISTS.filter(stat => !(stat in minimums) && after[stat] < before[stat]).map(stat => `${stat} ${before[stat]} to ${after[stat]}`),
  ...(after.SpiritUnreserved < 0 ? [`spirit exceeded by ${-after.SpiritUnreserved}`] : [])
]

const changed = (before, after) => Object.fromEntries([...new Set([...Object.keys(before), ...Object.keys(after)])]
  .filter(stat => Math.abs((after[stat] ?? 0) - (before[stat] ?? 0)) > 1e-6)
  .map(stat => [stat, [before[stat] ?? 0, after[stat] ?? 0]]))

const simulate = request => runLua(path.join(__dirname, 'simulate.lua'), request)

const round = value => Math.abs(value) >= 100 ? Math.round(value) : +value.toFixed(2)
const signed = (value, base) => `${value > 0 ? '+' : ''}${(value / (base || 1) * 100).toFixed(1)}%`

const compareEnemies = async (request, run = simulate) => {
  const main = request.config?.enemyIsBoss ?? 'Pinnacle'
  const others = ENEMIES.filter(enemy => enemy !== main)
  const against = enemy => run({ ...request, passives: enemy === main ? request.passives : undefined, config: { ...request.config, enemyIsBoss: enemy } })
  const [result, ...rest] = await Promise.all([main, ...others].map(against))
  const gain = ({ before, variants }, i) => variants[i].after && before.TotalDPS ? variants[i].after.TotalDPS / before.TotalDPS - 1 : 0
  return {
    ...result,
    variants: result.variants.map((variant, i) => {
      const here = gain(result, i)
      const reversed = others
        .map((enemy, j) => [enemy, gain(rest[j], i)])
        .filter(([, there]) => here * there < 0 && Math.min(Math.abs(here), Math.abs(there)) > NOTICEABLE)
        .map(([enemy, there]) => `DPS ${signed(here)} against ${main}, ${signed(there)} against ${enemy}`)
      return { ...variant, reversed }
    })
  }
}

const describe = (before, { name, error, after, points, reversed = [] }, minimums) => [
  `## ${name}`,
  ...(error ? [`ERROR: ${error}`] : [
    ...Object.entries(changed(before, after)).map(([stat, [from, to]]) => `${stat} ${round(from)} to ${round(to)}${from ? ` (${signed(to - from, from)})` : ''}`),
    ...(points.added.length ? [`passives added: ${points.added.join(', ')}`] : []),
    ...(points.removed.length ? [`passives removed: ${points.removed.join(', ')}`] : []),
    ...[...alerts(before, after, minimums), ...reversed].map(alert => `WARNING: ${alert}`)
  ])
]

const ranking = (before, list, nodes) => list
  .map(entry => ({ ...entry, score: (entry.TotalDPS / (before.TotalDPS || 1) + entry.TotalEHP / before.TotalEHP) / entry[nodes].length }))
  .filter(({ score }) => nodes === 'dependents' || score > 0)
  .sort((a, b) => b.score - a.score)
  .slice(0, 20)
  .map(entry => `${entry.id} ${entry.name}, ${entry[nodes].length} points, DPS ${signed(entry.TotalDPS, before.TotalDPS)}, EHP ${signed(entry.TotalEHP, before.TotalEHP)}: ${entry[nodes].join(', ')}`)

const report = ({ before, points, variants, passives }, minimums) => [
  '## Before',
  ...Object.entries(before).map(([stat, value]) => `${stat} ${round(value)}`),
  ...alerts(before, before, minimums).map(alert => `WARNING: ${alert}`),
  `points: ${JSON.stringify(points)}`,
  ...variants.flatMap(variant => ['', ...describe(before, variant, minimums)]),
  ...(passives ? ['', '## Passives to take, gain per point', ...ranking(before, passives.take, 'path'), '', '## Passives to remove, smallest loss per point', ...ranking(before, passives.remove, 'dependents')] : [])
]

module.exports = { simulate, alerts, changed, compareEnemies, report }

if (require.main === module) {
  const [build, request] = process.argv.slice(2)
  const main = async () => {
    if (!build || !request) throw new Error('Usage: node lib/simulate.js <character.xml> <request.json>')
    const wanted = JSON.parse(fs.readFileSync(request, 'utf8'))
    const result = await compareEnemies({ variants: [], ...wanted, xml: fs.readFileSync(build, 'utf8') })
    console.log(report(result, wanted.minimums).join('\n'))
  }
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
