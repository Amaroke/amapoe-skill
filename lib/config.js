const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { compare, prepare } = require('./filter.js')
const { planKalandra } = require('./kalandra.js')
const { readCharacter } = require('./poe-ninja.js')
const { readSearches } = require('./searches.js')
const { readSettings } = require('./settings.js')
const { tabletPieces } = require('./tablets.js')
const { chooseTrash, juicyPieces, pairClauses } = require('./waystones.js')

const TEMPLATE = path.join(__dirname, '..', 'README.md')
const INFO = 'INFO'

const DEFENCES = { physical: 'PhysicalMaximumHitTaken', fire: 'FireMaximumHitTaken', cold: 'ColdMaximumHitTaken', lightning: 'LightningMaximumHitTaken', chaos: 'ChaosMaximumHitTaken', 'life regeneration': 'LifeRegenRecovery' }

const explainWaystones = (stats, { trash, risky, kept, scores }, missed) => [
  `character: ${Object.entries(DEFENCES).map(([name, stat]) => `${name} ${Math.round(stats[stat])}`).join(', ')}`,
  ...scores.map(({ mod, danger, change }) => `score ${danger}: ${mod}${change ? ` (${change})` : ''}`),
  ...trash.map(({ mod, reason }) => `discarded alone: ${mod} (${reason})`),
  ...risky.map(({ mod }) => `discarded with another one: ${mod}`),
  ...missed.map(pair => `pair not searched, no room left: ${pair.join(' + ')}`),
  ...kept.map(({ mod, reason }) => `accepted: ${mod} (${reason})`)
]

const planId = sections => createHash('sha256').update(JSON.stringify(sections.filter(({ status }) => status !== INFO).map(({ name, status, lines, digest }) => [name, status, lines, digest]))).digest('hex').slice(0, 8)

const report = sections => sections.map(({ name, status, lines }) => [`${name}: ${status}`, ...lines].join('\n')).join('\n\n')

const applyPlan = async (sections, id) => {
  if (id !== planId(sections)) throw new Error('The changes are not the ones that were approved, nothing was applied')
  const done = []
  for (const section of sections) {
    if (section.status !== 'TO CHANGE') continue
    try {
      done.push({ name: section.name, status: 'APPLIED', lines: await section.write() ?? [] })
    } catch (error) {
      done.push({ name: section.name, status: 'ERROR', lines: [error.message] })
    }
  }
  return done
}

const attempt = async (name, action) => {
  try {
    return await action()
  } catch (error) {
    return { name, status: 'ERROR', lines: [error.message] }
  }
}

const planFilter = async settings => {
  const { status, lines, text, write } = await prepare({ settings })
  return { name: settings.name, status, lines, digest: createHash('sha256').update(text).digest('hex'), write: () => { write() } }
}

const planOverlay = async settings => {
  if (!settings.character) throw new Error('Add your poe.ninja character link as "character" in settings.local.json')
  const { stats } = await readCharacter(settings.character)
  const choice = chooseTrash(stats, settings.waystones)
  const { trash, risky } = choice
  const searches = readSearches(fs.readFileSync(TEMPLATE, 'utf8'), {
    trash: trash.map(({ piece }) => piece).join('|'),
    pair: pairClauses(risky),
    ...juicyPieces(settings.waystones.juicy),
    ...tabletPieces(settings.tablets)
  })
  return [
    { name: 'WAYSTONE MODS', status: INFO, lines: explainWaystones(stats, choice, searches.flatMap(({ missed = [] }) => missed)) },
    planKalandra({ ...settings, trash }, searches)
  ]
}

const makePlan = async settings => (await Promise.all([
  attempt('KALANDRA', () => planOverlay(settings)),
  attempt(settings.filter.name, () => planFilter(settings.filter))
])).flat()

const main = async args => {
  const settings = readSettings()
  if (args.includes('--differences')) return console.log((await compare({ settings: settings.filter })).join('\n') || 'NO DIFFERENCE')

  const plan = await makePlan(settings)
  const id = args.includes('--apply') ? args[args.indexOf('--apply') + 1] : null
  if (id) {
    const done = await applyPlan(plan, id)
    console.log(report(done) || 'NOTHING TO APPLY')
    if (done.some(({ status }) => status === 'ERROR')) process.exitCode = 1
    return
  }
  console.log(report(plan))
  if (plan.some(({ status }) => status === 'TO CHANGE')) console.log(`\nPLAN ${planId(plan)}`)
  if (plan.some(({ status }) => status === 'ERROR')) process.exitCode = 1
}

module.exports = { planId, applyPlan, explainWaystones }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
