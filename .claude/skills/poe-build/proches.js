const { readPage } = require('./navigateur.js')

const READY = "document.querySelectorAll('table a[href*=\"/character/\"]').length > 0"
const EXTRACT = `[...document.querySelectorAll('tr')].filter(row => row.querySelector('a[href*="/character/"]')).map(row => ({
  url: row.querySelector('a[href*="/character/"]').href.split('#')[0],
  cells: [...row.cells].map(cell => cell.innerText.trim())
}))`

const searchUrl = (link, level) => {
  const url = new URL(link)
  if (url.hostname !== 'poe.ninja' || !url.pathname.startsWith('/poe2/builds/')) throw new Error('Lien attendu : une recherche de builds poe.ninja')
  for (const [key, value] of Object.entries({ 'min-level': level - 3, 'max-level': level + 3, sort: 'dps' })) url.searchParams.set(key, value)
  return url.href
}

const toNumber = text => {
  const [, value, unit] = text.replace(/,/g, '').match(/([\d.]+)\s*([kM]?)/) ?? [0, 0, '']
  return Math.round(value * ({ k: 1e3, M: 1e6 }[unit] ?? 1))
}

const closest = (rows, { level, dps, ehp }) => rows
  .filter(row => row.dps > dps && row.ehp > ehp)
  .sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level) || b.dps / dps + b.ehp / ehp - a.dps / dps - a.ehp / ehp)
  .slice(0, 3)

const readBuilds = async (link, level) => (await readPage(searchUrl(link, level), { ready: READY, extract: EXTRACT }))
  .map(({ url, cells: [name, level, life, shield, ehp, dps] }) => ({ url, name, level: +level, life, shield, ehp: toNumber(ehp), dps: toNumber(dps) }))

module.exports = { searchUrl, toNumber, closest, readBuilds }

if (require.main === module) {
  const [link, ...numbers] = process.argv.slice(2)
  const main = async () => {
    const [level, dps, ehp] = numbers.map(Number)
    if (!link || !(level && dps && ehp)) throw new Error('Usage : node proches.js <recherche poe.ninja> <niveau> <DPS> <EHP>')
    const rows = await readBuilds(link, level)
    const found = closest(rows, { level, dps, ehp })
    console.log(found.map(row => `${row.name}, niveau ${row.level}, DPS ${row.dps}, EHP ${row.ehp}, vie ${row.life} : ${row.url}`).join('\n') || `Aucun perso meilleur en DPS et en EHP parmi ${rows.length}`)
  }
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
