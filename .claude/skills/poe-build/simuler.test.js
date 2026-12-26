const { test, describe } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { simulate, alerts, changed } = require('./simuler.js')

const xml = fs.readFileSync(path.join(__dirname, 'donnees', 'essai.xml'), 'utf8')
const sword = dps => `Rarity: RARE
Test Edge
Holy Longsword
Quality: 20
Sockets: S S
Rune: Perfect Iron Rune
Rune: Perfect Iron Rune
Implicits: 0
${dps}% increased Physical Damage
Adds 51 to 86 Physical Damage
28% increased Attack Speed`
const run = variantes => simulate({ xml, variantes })
const one = async (...changements) => (await run([{ nom: 'essai', changements }]))

describe('simulateur', { concurrency: 4 }, () => {
  test('retrouve les stats calculées par poe.ninja', async () => {
    const { avant } = await run([])
    for (const stat of ['TotalDPS', 'TotalEHP', 'Life', 'Armour', 'Str', 'Dex']) {
      const expected = +xml.match(new RegExp(`<PlayerStat[^>]*stat="${stat}"[^>]*>`))[0].match(/value="([^"]*)"/)[1]
      assert.ok(Math.abs(avant[stat] / expected - 1) < 0.02, `${stat} ${avant[stat]} au lieu de ${expected}`)
    }
  })

  test('compare des objets, chaque variante partant du build de départ', async () => {
    const { avant, variantes: [weak, strong, none] } = await run([
      { nom: 'faible', changements: [{ emplacement: 'Weapon 2', objet: sword(50) }] },
      { nom: 'forte', changements: [{ emplacement: 'Weapon 2', objet: sword(179) }] },
      { nom: 'rien', changements: [] }
    ])
    assert.ok(strong.apres.TotalDPS > weak.apres.TotalDPS)
    assert.deepStrictEqual(none.apres, avant)
  })

  test('applique une condition de combat', async () => {
    const voracious = { passifs: { ajouter: [46060] } }
    const { variantes: [without, leeching, both, wrong] } = await run([
      { nom: 'sans', changements: [voracious] },
      { nom: 'leech', changements: [{ config: { conditionLeeching: true } }] },
      { nom: 'les deux', changements: [{ config: { conditionLeeching: true } }, voracious] },
      { nom: 'faute', changements: [{ config: { leeching: true } }] }
    ])
    assert.equal(without.apres.Speed, leeching.apres.Speed)
    assert.ok(both.apres.Speed > leeching.apres.Speed)
    assert.match(wrong.erreur, /conditionLeeching/)
  })

  test('applique les conditions communes à tout le calcul', async () => {
    const { avant, variantes: [{ apres }] } = await simulate({ xml, config: { conditionEnemyShocked: true }, variantes: [{ nom: 'rien', changements: [] }] })
    assert.ok(avant.TotalDPS > 80000)
    assert.deepStrictEqual(apres, avant)
  })

  test('change les runes et l\'enchantement', async () => {
    const { avant, variantes: [{ apres }] } = await one({ emplacement: 'Gloves', runes: ['Perfect Body Rune'] })
    assert.ok(apres.Life > avant.Life)
    const shocked = { config: { conditionEnemyShocked: true } }
    const { variantes: [without, anointed] } = await run([
      { nom: 'sans', changements: [shocked] },
      { nom: 'avec', changements: [shocked, { emplacement: 'Amulet', enchantement: 'Frazzled' }] }
    ])
    assert.ok(anointed.apres.TotalDPS > without.apres.TotalDPS)
  })

  test('change les gemmes et leurs sets d\'armes', async () => {
    const { avant, variantes: [{ apres, erreur }] } = await one({ skill: 'Charged Slash', retirer: ['Elemental Armament II'] })
    assert.equal(erreur, undefined)
    assert.ok(apres.TotalDPS < avant.TotalDPS)
    const back = await one({ skill: 'Charged Slash', retirer: ['Elemental Armament II'] }, { skill: 'Charged Slash', ajouter: ['Elemental Armament II'] })
    assert.ok(Math.abs(back.variantes[0].apres.TotalDPS / avant.TotalDPS - 1) < 0.001)
    const moved = await one({ skill: 'Charged Slash', sets: [3] })
    assert.notEqual(moved.variantes[0].apres.TotalDPS, avant.TotalDPS)
  })

  test('prend un passif avec son chemin et en retire un avec sa suite', async () => {
    const { variantes: [{ points, apres }], avant } = await one({ passifs: { ajouter: [19598] } })
    assert.ok(points.ajoutes.includes(19598))
    assert.ok(apres.Life > 0 && avant.Life > 0)
    const removed = await one({ passifs: { retirer: [46060] } })
    assert.match(removed.variantes[0].erreur, /46060/)
  })

  test('change un nœud d\'attribut', async () => {
    const { avant, variantes: [{ apres }] } = await one({ passifs: { attributs: { 14340: 'Strength' } } }, { passifs: { attributs: { 2847: 'Strength' } } }, { passifs: { attributs: { 7741: 'Strength' } } })
    assert.equal(apres.Str + apres.Dex, avant.Str + avant.Dex)
    assert.ok(apres.Str > avant.Str)
  })

  test('signale un changement impossible sans bloquer les autres', async () => {
    const { variantes } = await run([
      { nom: 'a', changements: [{ emplacement: 'Chapeau', objet: sword(1) }] },
      { nom: 'b', changements: [{ skill: 'Charged Slash', ajouter: ['Pas Une Gemme'] }] },
      { nom: 'c', changements: [{ emplacement: 'Gloves', runes: ['Pas Une Rune'] }] },
      { nom: 'd', changements: [{ inconnu: true }] },
      { nom: 'e', changements: [{ emplacement: 'Gloves', objet: sword(1) }] },
      { nom: 'f', changements: [{ emplacement: 'Weapon 2', objet: `${sword(1)}\nTexte sans effet connu` }] },
      { nom: 'g', changements: [] }
    ])
    assert.match(variantes[0].erreur, /Chapeau/)
    assert.match(variantes[1].erreur, /Pas Une Gemme/)
    assert.match(variantes[2].erreur, /Pas Une Rune/)
    assert.match(variantes[3].erreur, /inconnu/)
    assert.match(variantes[4].erreur, /Gloves/)
    assert.match(variantes[5].erreur, /Texte sans effet/)
    assert.equal(variantes[6].erreur, undefined)
  })

  test('classe les passifs à prendre et à retirer', async () => {
    const { passifs } = await simulate({ xml, passifs: { points: 3 } })
    assert.ok(passifs.prendre.length)
    assert.ok(passifs.prendre.every(({ chemin }) => chemin.length <= 3))
    assert.ok(passifs.retirer.length)
    assert.ok(!passifs.retirer.some(({ nom }) => ['Giant\'s Blood', 'Gemcrust Skull', 'Eye of Hinekora'].includes(nom)))
    assert.ok(passifs.retirer.every(({ TotalDPS, TotalEHP }) => Number.isFinite(TotalDPS) && Number.isFinite(TotalEHP)))
  })

  test('change le skill mesuré', async () => {
    const { avant } = await simulate({ xml, variantes: [], principal: 'Thunderous Leap', set: 2 })
    const { avant: slash } = await run([])
    assert.notEqual(avant.TotalDPS, slash.TotalDPS)
    await assert.rejects(simulate({ xml, variantes: [], principal: 'Fireball' }), /Fireball/)
  })

  test('alerte sur les prérequis, les résistances et l\'esprit', () => {
    const avant = { Str: 155, ReqStr: 153, FireResist: 75, ChaosResist: 40, SpiritUnreserved: 4 }
    assert.deepStrictEqual(alerts(avant, avant), [])
    assert.deepStrictEqual(alerts(avant, { Str: 140, ReqStr: 153, FireResist: 70, ChaosResist: 45, SpiritUnreserved: -6 }), [
      'Str 140 sous les 153 requis',
      'FireResist 75 vers 70',
      'esprit dépassé de 6'
    ])
  })

  test('garde seulement les stats changées', () => {
    assert.deepStrictEqual(changed({ Life: 100, Mana: 50 }, { Life: 120, Mana: 50 }), { Life: [100, 120] })
  })
})
