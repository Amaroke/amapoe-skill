const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { compare, prepare } = require('./filter.js')
const { planKalandra } = require('./kalandra.js')
const { readSearches } = require('./searches.js')

const LOCAL = path.join(__dirname, '..', '..', '..', 'settings.local.json')

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const merge = (base, local) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(local)])]
  .map(key => [key, isObject(base[key]) && isObject(local[key]) ? merge(base[key], local[key]) : key in local ? local[key] : base[key]]))

const planId = sections => createHash('sha256').update(JSON.stringify(sections.map(({ name, status, lines, digest }) => [name, status, lines, digest]))).digest('hex').slice(0, 8)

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

const makePlan = settings => Promise.all([
  attempt('KALANDRA', () => planKalandra(settings, readSearches(fs.readFileSync(path.join(__dirname, 'searches.md'), 'utf8'), settings.trash))),
  attempt(settings.filter.name, () => planFilter(settings.filter))
])

const main = async args => {
  if (!fs.existsSync(LOCAL)) throw new Error('Copy settings.local.example.json to settings.local.json and fill it in')
  const settings = merge(require('./settings.json'), JSON.parse(fs.readFileSync(LOCAL, 'utf8')))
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

module.exports = { merge, planId, applyPlan }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
