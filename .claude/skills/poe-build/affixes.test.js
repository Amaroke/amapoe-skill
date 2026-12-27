const { test, before } = require('node:test')
const assert = require('node:assert')
const { findBase, listBases, topMods, runesFor } = require('./affixes.js')
const { load, ready } = require('../../../lib/data.js')

before(() => ready())

const texts = name => topMods(name).map(mod => mod.text)

test('gives the top tiers of a Strength helmet', () => {
  const [life] = topMods('Fierce Greathelm').filter(mod => mod.text.endsWith('to maximum Life') && !mod.text.includes(' / '))
  assert.deepStrictEqual(life, { side: 'P', level: 65, text: '+(160-179) to maximum Life', trade: ['# to maximum Life'] })
})

test('tells the base attributes apart', () => {
  assert.ok(texts('Fierce Greathelm').some(text => /increased Armour$/.test(text)))
  assert.ok(!texts('Fierce Greathelm').some(text => /maximum Energy Shield/.test(text)))
  const focus = listBases('Helmet', ['int']).at(-1)
  assert.ok(texts(focus.name).some(text => /maximum Energy Shield/.test(text)))
  assert.ok(!texts(focus.name).some(text => /increased Armour$/.test(text)))
})

test('covers caster weapons, jewels, charms and flasks', () => {
  assert.ok(texts(listBases('Wand')[0].name).some(text => /Spell/.test(text)))
  assert.ok(texts('Ruby').some(text => /increased Area of Effect/.test(text)))
  assert.ok(texts('Thawing Charm').some(text => /increased Duration/.test(text)))
  assert.ok(texts('Ultimate Life Flask').some(text => /increased Amount Recovered/.test(text)))
  assert.ok(!texts('Ultimate Life Flask').some(text => /to maximum Life/.test(text)))
})

test('gives the runes of the slot', () => {
  assert.deepStrictEqual(runesFor('Holy Longsword')['Perfect Iron Rune'], ['20% increased Physical Damage'])
  assert.ok(runesFor('Fierce Greathelm')['Tzamoto\'s Soul Core of Ferocity'])
  assert.ok(!runesFor('Holy Longsword')['Tzamoto\'s Soul Core of Ferocity'])
  assert.deepStrictEqual(runesFor('Ruby'), {})
})

test('links every rune slot to a base', () => {
  const runes = load('runes')
  const bases = Object.keys(load('bases')).map(name => Object.keys(runesFor(name)))
  const usable = new Set(bases.flat())
  assert.deepStrictEqual(Object.keys(runes).filter(rune => !usable.has(rune)), [])
  for (const [slot, type] of [['shield', 'Tower Shield'], ['sword', 'Two Hand Sword']]) {
    const [rune] = Object.entries(runes).find(([, slots]) => slots[slot])
    assert.ok(runesFor(listBases(type)[0].name)[rune].includes(runes[rune][slot][0]), rune)
  }
})

test('every wearable base has affixes', () => {
  for (const type of ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Ring', 'Amulet', 'Quiver', 'Focus', 'Wand', 'Staff', 'Sceptre', 'Bow', 'Crossbow', 'Quarterstaff', 'Spear'])
    for (const { name } of listBases(type)) assert.ok(topMods(name).length > 5, name)
})

test('rejects an unknown base with suggestions', () => {
  assert.throws(() => findBase('Greathelm'), /Fierce Greathelm/)
  assert.throws(() => listBases('Hat'), /Helmet/)
})
