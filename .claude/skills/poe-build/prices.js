const { readPage } = require('../../../lib/poe-ninja.js')

const READY = "document.querySelectorAll('table tbody tr').length > 0"
const EXTRACT = `[...document.querySelectorAll('table')].map(table => {
  const column = [...table.querySelectorAll('th')].findIndex(head => head.innerText.trim() === 'Value')
  return [...table.querySelectorAll('tbody tr')].filter(row => row.cells[column]).map(row => ({
    name: row.cells[0].innerText,
    value: row.cells[column].innerText.trim(),
    unit: row.cells[column].querySelector('img')?.alt || row.cells[column].querySelector('img')?.title || '',
    quantity: row.cells[column + 2]?.querySelector('img') ? row.cells[column + 2].innerText.trim() : '1'
  }))
}).flat()`

const priceUrl = (league, category, name) => {
  const url = new URL(`https://poe.ninja/poe2/economy/${league}/${category}`)
  url.searchParams.set('name', name)
  return url.href
}

const findPrice = (rows, wanted) => {
  const named = rows.map(row => ({ ...row, name: row.name.split('\n')[0].trim() }))
  const target = wanted.toLowerCase()
  const exact = named.filter(({ name }) => name.toLowerCase() === target)
  const found = exact.length ? exact : named.filter(({ name }) => name.toLowerCase().startsWith(`${target},`))
  return found.map(({ name, value, unit, quantity = '1' }) => Number(quantity) === 1 ? `${name}: ${value} ${unit}`.trim() : `${value} ${unit} for ${quantity} ${name}`).join('\n') || `${wanted}: price not found`
}

module.exports = { priceUrl, findPrice }

if (require.main === module) {
  const [league, ...items] = process.argv.slice(2)
  const main = async () => {
    const wanted = items.map(item => item.split('=')).filter(([category, name]) => category && name)
    if (!league || !wanted.length || wanted.length !== items.length) throw new Error('Usage: node prices.js <league> "<category>=<name>" [more]')
    const lines = await Promise.all(wanted.map(([category, name]) => readPage(priceUrl(league, category, name), { ready: READY, extract: EXTRACT, timeout: 30000 })
      .then(rows => findPrice(rows, name), error => `${name}: ${error.message.split('\n')[0]}`)))
    console.log(lines.join('\n'))
  }
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
