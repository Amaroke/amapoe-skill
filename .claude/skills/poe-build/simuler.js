const fs = require('node:fs')
const path = require('node:path')
const { runLua } = require('./pob.js')

const RESISTS = ['FireResist', 'ColdResist', 'LightningResist', 'ChaosResist']

const alerts = (before, after) => [
  ...['Str', 'Dex', 'Int'].filter(stat => after[stat] < after[`Req${stat}`]).map(stat => `${stat} ${after[stat]} sous les ${after[`Req${stat}`]} requis`),
  ...RESISTS.filter(stat => after[stat] < before[stat]).map(stat => `${stat} ${before[stat]} vers ${after[stat]}`),
  ...(after.SpiritUnreserved < 0 ? [`esprit dépassé de ${-after.SpiritUnreserved}`] : [])
]

const changed = (before, after) => Object.fromEntries([...new Set([...Object.keys(before), ...Object.keys(after)])]
  .filter(stat => Math.abs((after[stat] ?? 0) - (before[stat] ?? 0)) > 1e-6)
  .map(stat => [stat, [before[stat] ?? 0, after[stat] ?? 0]]))

const simulate = request => runLua(path.join(__dirname, 'simuler.lua'), request)

const round = value => Math.abs(value) >= 100 ? Math.round(value) : +value.toFixed(2)
const signed = (value, base) => `${value > 0 ? '+' : ''}${(value / (base || 1) * 100).toFixed(1)} %`

const describe = (before, { nom, erreur, apres, points }) => [
  `## ${nom}`,
  ...(erreur ? [`ERREUR : ${erreur}`] : [
    ...Object.entries(changed(before, apres)).map(([stat, [from, to]]) => `${stat} ${round(from)} vers ${round(to)}${from ? ` (${signed(to - from, from)})` : ''}`),
    ...(points.ajoutes.length ? [`passifs ajoutés : ${points.ajoutes.join(', ')}`] : []),
    ...(points.retires.length ? [`passifs retirés : ${points.retires.join(', ')}`] : []),
    ...alerts(before, apres).map(alert => `ALERTE : ${alert}`)
  ])
]

const ranking = (before, list, nodes) => list
  .map(entry => ({ ...entry, score: (entry.TotalDPS / (before.TotalDPS || 1) + entry.TotalEHP / before.TotalEHP) / entry[nodes].length }))
  .filter(({ score }) => nodes === 'suite' || score > 0)
  .sort((a, b) => b.score - a.score)
  .slice(0, 20)
  .map(entry => `${entry.id} ${entry.nom}, ${entry[nodes].length} points, DPS ${signed(entry.TotalDPS, before.TotalDPS)}, EHP ${signed(entry.TotalEHP, before.TotalEHP)} : ${entry[nodes].join(', ')}`)

const report = ({ avant, points, variantes, passifs }) => [
  '## Avant',
  ...Object.entries(avant).map(([stat, value]) => `${stat} ${round(value)}`),
  ...alerts(avant, avant).map(alert => `ALERTE : ${alert}`),
  `points : ${JSON.stringify(points)}`,
  ...variantes.flatMap(variant => ['', ...describe(avant, variant)]),
  ...(passifs ? ['', '## Passifs à prendre, gain par point', ...ranking(avant, passifs.prendre, 'chemin'), '', '## Passifs à retirer, moindre perte par point', ...ranking(avant, passifs.retirer, 'suite')] : [])
]

module.exports = { simulate, alerts, changed, report }

if (require.main === module) {
  const [build, request] = process.argv.slice(2)
  const main = async () => {
    if (!build || !request) throw new Error('Usage : node simuler.js <perso.xml> <demande.json>')
    const result = await simulate({ ...JSON.parse(fs.readFileSync(request, 'utf8')), xml: fs.readFileSync(build, 'utf8') })
    console.log(report(result).join('\n'))
  }
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
