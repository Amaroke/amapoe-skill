const test = require('node:test')
const assert = require('node:assert')
const { parseFavour, readPrices, rank } = require('./prix.js')

const exchange = {
  core: { rates: { chaos: 20 } },
  items: [{ id: 'omen-of-whittling', name: 'Omen of Whittling' }],
  lines: [{ id: 'omen-of-whittling', primaryValue: 2, volumePrimaryValue: 100, sparkline: { totalChange: 5 } }]
}
const stash = {
  core: { rates: { chaos: 20 } },
  lines: [
    { name: 'Headhunter', baseType: 'Heavy Belt', primaryValue: 300, listingCount: 290, sparkLine: { totalChange: -24 } },
    { name: 'Grand Spectrum', baseType: 'Ruby', primaryValue: 3, listingCount: 40, sparkLine: { totalChange: 0 } },
    { name: 'Grand Spectrum', baseType: 'Emerald', primaryValue: 1, listingCount: 50, sparkLine: { totalChange: 0 } }
  ]
}
const prices = [...readPrices(exchange), ...readPrices(stash)]

test('lit le nom et le prix en Tribute', () => {
  assert.deepStrictEqual(parseFavour('Omen of Whittling=4200'), { name: 'Omen of Whittling', tribute: 4200 })
  assert.deepStrictEqual(parseFavour('Headhunter'), { name: 'Headhunter', tribute: null })
})

test('refuse un prix en Tribute invalide', () => {
  assert.throws(() => parseFavour('Headhunter=abc'), /Tribute invalide/)
  assert.throws(() => parseFavour('Headhunter=0'), /Tribute invalide/)
})

test('convertit les prix en chaos', () => {
  assert.strictEqual(prices[0].chaos, 40)
  assert.strictEqual(prices[1].chaos, 6000)
})

test('classe par chaos pour 1000 Tribute, sans tenir compte de la casse', () => {
  const result = rank([parseFavour('omen of whittling=4000'), parseFavour('Headhunter=15000')], prices)
  assert.deepStrictEqual(result.map(r => r.name), ['Headhunter', 'Omen of Whittling'])
  assert.strictEqual(result[0].perThousand, 400)
  assert.strictEqual(result[1].perThousand, 10)
})

test('garde la variante la moins chère et signale les autres', () => {
  const [result] = rank([parseFavour('Grand Spectrum=1000')], prices)
  assert.strictEqual(result.chaos, 20)
  assert.strictEqual(result.variants, 2)
})

test('choisit la variante quand la base est donnée', () => {
  const [result] = rank([parseFavour('Grand Spectrum Ruby=1000')], prices)
  assert.strictEqual(result.chaos, 60)
  assert.strictEqual(result.variants, 1)
})

test('met les objets sans prix à la fin', () => {
  const result = rank([parseFavour('Inconnu=500'), parseFavour('Headhunter=15000')], prices)
  assert.strictEqual(result[1].name, 'Inconnu')
  assert.strictEqual(result[1].chaos, null)
})
