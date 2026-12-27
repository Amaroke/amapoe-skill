const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { simulate } = require('../poe-build/simuler.js')
const { maxHit, normalHits, check, choose, kept, currentMods, updateReadme, describe } = require('./danger.js')
const { places, mods } = require('./mods.json')

const TYPES = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos']
const named = (...names) => names.map(name => mods.find(({ nom }) => nom === name))
const defenses = (changes = {}) => ({
  coupBoss: 2100,
  types: Object.fromEntries(TYPES.map(type => [type, {
    vie: 2400,
    armure: type === 'Chaos' ? 0 : 12000,
    reduction: 0,
    reductionMax: 90,
    resistance: type === 'Physical' ? 0 : 80,
    resistanceMax: type === 'Physical' ? 0 : 75,
    facteur: 1,
    fixe: 0,
    partage: { [type]: 100 },
    ...changes[type]
  }]))
})
const reference = normalHits(defenses())
const strong = Object.fromEntries(TYPES.map(type => [type, { vie: 9000 }]))

test('calcule le coup maximum depuis la vie, les résistances et l\'armure', () => {
  assert.strictEqual(maxHit(defenses(), 'Chaos', [], { critique: 0 }), 9600)
  assert.strictEqual(maxHit(defenses({ Physical: { armure: 0 } }), 'Physical', [], { critique: 0 }), 2400)
  const hit = maxHit(defenses(), 'Physical', [], { critique: 0 })
  assert.ok(Math.abs(hit * (1 - 12000 / (12000 + 10 * hit)) - 2400) < 2)
})

test('applique chaque mod au bon type de dégâts', () => {
  const without = type => maxHit(defenses(), type, [])
  const after = (type, name) => maxHit(defenses(), type, named(name))
  for (const type of TYPES) for (const name of ['dégâts des monstres', 'critique des monstres', 'sol choqué']) assert.ok(after(type, name) < without(type), `${name} ${type}`)
  assert.strictEqual(after('Physical', 'baisse des résistances maximales'), without('Physical'))
  assert.ok(after('Chaos', 'baisse des résistances maximales') < without('Chaos'))
  assert.strictEqual(after('Chaos', 'pénétration des résistances élémentaires'), without('Chaos'))
  assert.ok(after('Fire', 'pénétration des résistances élémentaires') < without('Fire'))
  assert.strictEqual(after('Chaos', 'malédiction Elemental Weakness'), without('Chaos'))
  assert.ok(after('Cold', 'malédiction Elemental Weakness') < without('Cold'))
  assert.ok(after('Physical', "bris d'armure") < without('Physical'))
})

test('le surplus de résistance absorbe Elemental Weakness', () => {
  const rich = defenses({ Fire: { resistance: 105 } })
  assert.strictEqual(maxHit(rich, 'Fire', named('malédiction Elemental Weakness')), maxHit(rich, 'Fire', []))
})

test('tient d\'abord le coup du boss', () => {
  const { chosen, worst } = choose(defenses(), mods, { modsMax: 2, ignores: ['sol choqué'], current: [], reference: { ...reference, Fire: reference.Fire * 5 } })
  assert.deepStrictEqual(chosen.map(({ nom }) => nom), ['dégâts des monstres', 'critique des monstres'])
  assert.ok(worst >= 2100)
})

test('un physique plus bas que le reste mais normal pour ses pairs n\'est pas un retard', () => {
  const solid = defenses(strong)
  const { late } = choose(solid, mods, { modsMax: 2, ignores: ['sol choqué'], current: [], reference: { ...normalHits(solid), Fire: normalHits(solid).Fire * 2 } })
  assert.ok(normalHits(solid).Physical < normalHits(solid).Fire)
  assert.strictEqual(late, 'Fire')
})

test('jette les mods du type en retard une fois le coup du boss tenu', () => {
  const solid = defenses(strong)
  const names = type => choose(solid, mods, { modsMax: 2, ignores: ['sol choqué'], current: [], reference: { ...normalHits(solid), [type]: normalHits(solid)[type] * 3 } }).chosen.map(({ nom }) => nom)
  assert.ok(names('Fire').includes('malédiction Elemental Weakness') || names('Fire').includes('pénétration des résistances élémentaires'))
  assert.ok(names('Chaos').includes('baisse des résistances maximales'))
  assert.ok(names('Physical').every(name => ['dégâts des monstres', 'critique des monstres'].includes(name)))
})

test('ne jette qu\'un mod si le perso tient déjà le coup du boss', () => {
  const tank = defenses(Object.fromEntries(TYPES.map(type => [type, { vie: 50000 }])))
  assert.strictEqual(choose(tank, mods, { modsMax: 2, ignores: [], current: [], reference }).chosen.length, 1)
})

test('garde les mods actuels à gain presque égal', () => {
  const options = { modsMax: 2, ignores: ['sol choqué'], reference }
  const [damage, crit] = named('dégâts des monstres', 'critique des monstres')
  const twin = { ...damage, nom: 'jumeau', effet: { degats: 18 } }
  const all = [...mods, twin]
  assert.deepStrictEqual(choose(defenses(), all, { ...options, current: [crit, twin] }).chosen, [crit, twin])
  assert.deepStrictEqual(choose(defenses(), mods, { ...options, current: named('baisse des résistances maximales', 'pénétration des résistances élémentaires') }).chosen, [damage, crit])
})

test('ne jette jamais un mod ignoré', () => {
  const { chosen } = choose(defenses(), mods, { modsMax: 3, ignores: ['dégâts des monstres'], current: named('dégâts des monstres'), reference })
  assert.ok(!chosen.some(({ nom }) => nom === 'dégâts des monstres'))
  assert.throws(() => choose(defenses(), mods, { modsMax: 2, ignores: ['faute'], current: [], reference }), /Mod inconnu : faute/)
})

test('dit une seule fois le type de dégâts touché', () => {
  const [damage, crit] = named('dégâts des monstres', 'critique des monstres')
  const chaos = named('dégâts de chaos supplémentaires')[0]
  const lines = describe(defenses({ Physical: { armure: 0 } }), [damage], { chosen: [damage, crit], late: 'Physical', worst: 1000 }, { persos: 9, coups: reference })
  assert.match(lines[0], /^gardé : dégâts des monstres, coup maximum /)
  assert.match(lines[1], /^ajouté : critique des monstres/)
  for (const line of describe(defenses(), [], { chosen: [damage, crit, chaos], late: 'Chaos', worst: 1000 }, { persos: 9, coups: reference }).slice(0, 3)) assert.strictEqual(line.match(/chaos \d/g).length, 1, line)
})

test('donne la part de waystones à 6 mods gardée', () => {
  assert.strictEqual(kept(places, []), 100)
  assert.strictEqual(kept(places, named('dégâts des monstres', 'critique des monstres')), 63)
  assert.strictEqual(kept(places, named('dégâts des monstres', 'sol choqué')), 64)
})

test('chaque motif vise un seul mod', () => {
  const others = ['Monsters take 30% reduced Extra Damage from Critical Hits', 'Monsters have 33% chance to Poison on Hit', '+34% Monster Elemental Resistances', '25% more Monster Life', 'Monsters are Armoured', 'Players are periodically Cursed with Enfeeble', 'Players gain 35% reduced Flask Charges', 'Area has patches of Chilled Ground', '25% more Magic and Rare Monsters', 'Monster Rarity: +50%', 'Rare Monsters have 25% more chance of Monster Modifiers']
  for (const { motif, exemple } of mods) {
    const texts = [...mods.map(mod => mod.exemple), ...others].filter(text => new RegExp(motif, 'i').test(text))
    assert.deepStrictEqual(texts, [exemple], motif)
  }
})

const README = `# Titre

\`\`\`text
"er 1[56]\\)" "!corr|imum p|netrat"
\`\`\`

| Morceau | Effet |
| --- | --- |
| \`"!corr\\|imum p\\|netrat"\` | exclut |

\`\`\`text
"corr" "!imum p|netrat"
\`\`\`

### Mods dangereux

| Morceau | Mod visé |
| --- | --- |
| \`imum p\` | baisse des résistances maximales |
| \`netrat\` | pénétration des résistances élémentaires |

### Gros bonus
`

test('lit et remplace les mods du README', () => {
  assert.deepStrictEqual(currentMods(README, mods), named('baisse des résistances maximales', 'pénétration des résistances élémentaires'))
  const next = named('dégâts des monstres')
  const changed = updateReadme(README, mods, next)
  assert.deepStrictEqual(currentMods(changed, mods), next)
  assert.ok(changed.includes('"er 1[56]\\)" "!corr|sed mon"'))
  assert.ok(changed.includes('`"!corr\\|sed mon"`'))
  assert.ok(changed.includes('"corr" "!sed mon"'))
  assert.ok(!/imum p|netrat/.test(changed))
  assert.strictEqual(updateReadme(changed, mods, currentMods(README, mods)), README)
  assert.strictEqual(updateReadme(README.replace(/\n/g, '\r\n'), mods, next), changed.replace(/\n/g, '\r\n'))
})

test('refuse un README dont les mods dangereux sont illisibles', () => {
  assert.throws(() => currentMods('# Vide', mods), /Mods dangereux/)
  assert.throws(() => updateReadme(README.replaceAll('imum p|netrat', 'autre').replaceAll('imum p\\|netrat', 'autre'), mods, named('sol choqué')), /README/)
})

test('retrouve les coups maximum de Path of Building', async () => {
  const xml = fs.readFileSync(path.join(__dirname, '..', 'poe-build', 'donnees', 'essai.xml'), 'utf8')
  const { defenses } = await simulate({ xml, defenses: true })
  assert.ok(defenses.coupBoss > 1000)
  check(defenses)
  assert.throws(() => check({ ...defenses, types: { ...defenses.types, Fire: { ...defenses.types.Fire, coupMax: 1 } } }), /Fire/)
})
