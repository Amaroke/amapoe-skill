const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { load, ready } = require('./data.js')
const { compare, prepare } = require('./filter.js')
const { planKalandra } = require('./kalandra.js')
const mods = require('./mods.json')
const { readCharacter } = require('./poe-ninja.js')
const { readList } = require('./prices.js')
const { readSearches } = require('./searches.js')
const { LISTS, sellSearches } = require('./sell.js')
const { readSettings } = require('./settings.js')
const { tabletPieces } = require('./tablets.js')
const { bigBonus, chooseTrash } = require('./waystones.js')

const TEMPLATE = path.join(__dirname, '..', 'searches.md')
const INFO = 'INFO'
const ITEMS = 'https://repoe-fork.github.io/poe2/base_items.min.json'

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

const readItems = async () => {
  const response = await fetch(ITEMS, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`No item description, status ${response.status}`)
  const clean = (text = '') => text.replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1').replace(/\s+/g, ' ')
  return Object.values(await response.json())
    .filter(({ name, release_state: state }) => name && state === 'released')
    .map(({ name, properties }) => ({ name, text: [name, clean(properties?.description), clean(properties?.directions)].join('\n') }))
}

const itemTexts = async () => {
  await ready()
  const lines = [
    ...load('affixes').flatMap(([, , , , lines]) => lines),
    ...Object.values(load('bases')).map(({ implicit }) => implicit ?? ''),
    ...Object.values(load('runes')).flatMap(slots => Object.values(slots).flat()),
    ...mods.waystones,
    ...mods.tablets
  ]
  return [...await readItems(), ...[...new Set(lines)].map(text => ({ text }))]
}

const planSell = async ({ sell, kalandra }) => {
  const [texts, ...lists] = await Promise.all([itemTexts(), ...LISTS.map(async type => (await readList(kalandra.leagueId, type)).map(row => ({ ...row, type })))])
  const { searches, sold, missed, mentioned, unknown } = sellSearches(lists.flat(), sell, texts)
  return {
    name: 'SELL',
    status: INFO,
    lines: [
      `${sold} items worth ${sell.minimum} Chaos Orbs or more, in ${searches.length} searches`,
      ...missed.map(name => `not covered, its name is inside a cheaper one: ${name}`),
      ...mentioned.map(name => `covered, but also shows the items whose text mentions it: ${name}`),
      ...unknown.map(name => `to keep, but without a price on poe.ninja: ${name}`)
    ],
    searches
  }
}

const planOverlay = async settings => {
  if (!settings.character) throw new Error('Add your poe.ninja character link as "character" in settings.local.json')
  const [{ stats }, selling] = await Promise.all([readCharacter(settings.character), attempt('SELL', () => planSell(settings))])
  const { trash, kept } = chooseTrash(stats, settings.waystones)
  const searches = readSearches(fs.readFileSync(TEMPLATE, 'utf8'), {
    trash: trash.map(({ piece }) => piece).join('|'),
    juicy: bigBonus(settings.waystones.juicy),
    juicyPlus: bigBonus(settings.waystones.juicyPlus),
    ...tabletPieces(settings.tablets)
  })
  return [
    { name: 'WAYSTONE MODS', status: INFO, lines: [...trash.map(({ mod, reason }) => `discarded: ${mod} (${reason})`), ...kept.map(({ mod, reason }) => `accepted: ${mod} (${reason})`)] },
    selling,
    planKalandra({ ...settings, trash }, [...searches, ...(selling.searches ?? [])])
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

module.exports = { planId, applyPlan }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
