const test = require('node:test')
const assert = require('node:assert')
const { priceUrl, findPrice } = require('./prix.js')

const rows = [
  { name: 'Topotante\'s Soul Core of Dampening\nWIKI', value: '3.5', unit: 'Exalted Orb' },
  { name: 'Soul Core of Topotante\nWIKI', value: '1.2k', unit: 'Exalted Orb' },
  { name: 'Skysliver, Runeforged Winged Spear\nWIKI', value: '12', unit: 'Chaos Orb' },
  { name: 'Skysliver, Winged Spear\nWIKI', value: '2', unit: 'Divine Orb' }
]

test('construit la page filtrée d\'une catégorie', () => {
  assert.strictEqual(priceUrl('conquerorsofwraeclast', 'soul-cores', 'Soul Core of Topotante'), 'https://poe.ninja/poe2/economy/conquerorsofwraeclast/soul-cores?name=Soul+Core+of+Topotante')
})

test('prend le nom exact, pas un nom proche', () => {
  assert.strictEqual(findPrice(rows, 'soul core of topotante'), 'Soul Core of Topotante : 1.2k Exalted Orb')
})

test('donne chaque variante d\'un unique', () => {
  assert.strictEqual(findPrice(rows, 'Skysliver'), 'Skysliver, Runeforged Winged Spear : 12 Chaos Orb\nSkysliver, Winged Spear : 2 Divine Orb')
})

test('signale un nom absent', () => {
  assert.strictEqual(findPrice(rows, 'Frazzled'), 'Frazzled : prix introuvable')
})

test('donne la quantité quand le taux est inversé', () => {
  assert.strictEqual(findPrice([{ name: 'Flesh Catalyst\nWIKI', value: '1.0', unit: 'Chaos Orb', quantity: '8.5' }], 'Flesh Catalyst'), '1.0 Chaos Orb pour 8.5 Flesh Catalyst')
})

test('garde le prix unitaire pour une quantité de 1', () => {
  assert.strictEqual(findPrice([{ name: 'Idol of Sirrius', value: '1.2', unit: 'Divine Orb', quantity: '1.0' }], 'Idol of Sirrius'), 'Idol of Sirrius : 1.2 Divine Orb')
})
