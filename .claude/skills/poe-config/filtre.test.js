const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { build, compare, differences, newest, readLocal, update } = require('./filtre.js')

const HEAD = level => `#${'='.repeat(20)}\n# NeverSink's Indepth Loot Filter - for Path of Exile 2\n#${'='.repeat(20)}\n# TYPE:     ${level}-NOM\n\n`
const block = (state, tag, lines) => [`${state} # ${tag} !style`, ...lines.map(line => `\t${line}`)].join(state.startsWith('#') ? '\n#' : '\n')
const gold = state => [
  block('Show', '%D6 $type->gold $tier->stack2', ['StackSize >= 2000', 'BaseType == "Gold"', 'SetFontSize 40']),
  block(state, '%D5 $type->gold $tier->stack1', ['StackSize >= 650', 'BaseType == "Gold"', 'PlayEffect Orange Temp']),
  block('Hide', '%H3 $type->gold $tier->any', ['BaseType == "Gold"'])
]
const orb = (state, style) => block(state, '%D5 $type->currency $tier->d', ['Class == "Stackable Currency"', 'BaseType == "Exalted Orb"', ...style])
const scroll = (state, style) => block(state, '%H1 $type->currency $tier->supplieslow', ['Class == "Stackable Currency"', 'BaseType == "Scroll of Wisdom"', ...style])
const omen = (state, style) => block(state, '%H5 $type->currency->omen $tier->d', ['Class == "Omen"', 'BaseType == "Omen of Gambling"', ...style])
const rune = (state, style) => block(state, '%H5 $type->sockets->general $tier->d', ['Class == "Augment"', 'BaseType == "Ancient Rune of Decay" "Greater Iron Rune" "Greater Storm Rune"', ...style])
const rest = [
  block('Hide', '$type->currency $tier->exhide', ['Class == "Stackable Currency"', 'BaseType == "Exalted Orb"', 'SetFontSize 18']),
  block('Hide', '$type->sockets->general $tier->exhide', ['Class == "Augment"', 'BaseType == "Greater Iron Rune" "Iron Rune"', 'SetFontSize 18']),
  block('Show', '$type->currency $tier->restex', ['Class == "Stackable Currency"', 'SetFontSize 45'])
]
const filter = (level, blocks) => `${HEAD(level)}${blocks.join('\n\n')}\n`
const levels = () => ({
  6: filter(6, [...gold('#Show'), orb('Hide', ['SetFontSize 40']), scroll('Hide', ['SetFontSize 35']), omen('Hide', ['SetFontSize 40']), rune('Hide', ['SetFontSize 40']), ...rest]),
  5: filter(5, [...gold('Show'), orb('Show', ['SetFontSize 41', 'PlayAlertSound 2 300']), scroll('Hide', ['SetFontSize 35']), omen('Show', ['PlayEffect White']), rune('Show', ['SetFontSize 42', 'PlayEffect White']), ...rest]),
  4: filter(4, [...gold('Show'), orb('Show', ['SetFontSize 99']), scroll('Hide', ['SetFontSize 35']), omen('Show', ['PlayEffect White']), rune('Show', ['SetFontSize 42', 'PlayEffect White']), ...rest]),
  1: filter(1, [...gold('Show'), orb('Show', ['SetFontSize 99']), scroll('Show', ['SetFontSize 36']), omen('Show', ['PlayEffect White']), rune('Show', ['SetFontSize 42', 'PlayEffect White']), ...rest])
})

test('affiche les currencies cachées avec le style du niveau le plus strict qui les montre', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # %D5 \$type->currency \$tier->d !style\n\tClass == "Stackable Currency"\n\tBaseType == "Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 300\n/)
  assert.match(text, /\nShow # %H1 .*supplieslow !style\n\tClass.*\n\tBaseType == "Scroll of Wisdom"\n\tSetFontSize 36\n/)
  assert.match(text, /\nShow # .*omen \$tier->d !style\n\tClass == "Omen"\n\tBaseType.*\n\tPlayEffect White\n/)
})

test('ne laisse aucune currency cachée et garde le reste du niveau 6', () => {
  const text = build(levels(), 500)
  assert.doesNotMatch(text, /^Hide.*\$type->currency/m)
  assert.match(text, /^Hide # \$type->sockets->general/m)
  assert.match(text, /^Show # \$type->currency \$tier->restex/m)
})

test('affiche les Greater Runes et garde les autres runes cachées', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Greater Iron Rune" "Greater Storm Rune"\n\tSetFontSize 42\n\tPlayEffect White\n/)
  assert.match(text, /\nHide # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Ancient Rune of Decay"\n\tSetFontSize 40\n/)
  assert.match(text, /\nHide # .*sockets->general \$tier->exhide !style\n\tClass == "Augment"\n\tBaseType == "Iron Rune"\n/)
})

test('affiche le gold à partir du seuil et cache le reste', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # .*gold \$tier->stack1 !style\n\tStackSize >= 500\n\tBaseType == "Gold"\n\tPlayEffect Orange Temp\n/)
  assert.match(text, /\tStackSize >= 2000\n/)
  assert.match(text, /^Hide # .*gold \$tier->any/m)
})

test('baisse le volume d une seule base et garde celui des autres', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->b\n\tBaseType == "Chaos Orb" "Vaal Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n'
  const text = build(source, 500, { volumes: { 'Vaal Orb': 100 } })
  assert.match(text, /\nShow # .*tier->b\n\tBaseType == "Vaal Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 100\n\nShow # .*tier->b\n\tBaseType == "Chaos Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n/)
  assert.throws(() => build(levels(), 500, { volumes: { 'Vaal Orb': 100 } }), /Vaal Orb/)
})

test('règle le volume par palier sans toucher aux autres sons ni aux volumes par objet', () => {
  const source = levels()
  source[6] += [
    '',
    block('Show', '$type->sockets->general $tier->c', ['BaseType == "Cat Idol"', 'PlayAlertSound 2 300']),
    block('Show', '$type->specialcurrency->wombgifts $tier->c', ['BaseType == "Ornate Wombgift"', 'PlayAlertSound 2 300']),
    block('Show', '$type->currency->splinter $tier->t4', ['BaseType == "Breach Splinter"', 'PlayAlertSound 2 100']),
    block('Show', '$type->gems->lineage $tier->c', ['BaseType == "Heft"', 'PlayAlertSound 3 300']),
    ''
  ].join('\n\n')
  const text = build(source, 500, { paliers: { c: 50, d: 0, t4: 40 }, volumes: { 'Exalted Orb': 60 } })
  assert.match(text, /"Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 60\n/)
  assert.match(text, /"Cat Idol"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /"Ornate Wombgift"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /"Breach Splinter"\n\tPlayAlertSound 2 40\n/)
  assert.match(text, /"Heft"\n\tPlayAlertSound 3 300\n/)
  assert.match(build(levels(), 500, { paliers: { d: 0 } }), /"Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 0\n/)
  assert.throws(() => build(levels(), 500, { paliers: { z: 50 } }), /palier z/)
})

test('masque les bases demandées et garde les autres du même bloc', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->c\n\tClass == "Stackable Currency"\n\tBaseType == "Chance Shard" "Orb of Alchemy"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n\tMinimapIcon 1 Yellow Circle\n'
  const text = build(source, 500, { masques: ['Scroll of Wisdom', 'Chance Shard'] })
  assert.match(text, /\nHide # .*supplieslow !style\n\tClass.*\n\tBaseType == "Scroll of Wisdom"\n\tSetFontSize 36\n/)
  assert.match(text, /\nHide # .*tier->c\n\tClass.*\n\tBaseType == "Chance Shard"\n\tSetFontSize 42\n\nShow # .*tier->c\n\tClass.*\n\tBaseType == "Orb of Alchemy"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n\tMinimapIcon/)
  assert.doesNotMatch(text, /^Show.*\n(\t.*\n)*\tBaseType.*"(Scroll of Wisdom|Chance Shard)"/m)
  assert.throws(() => build(levels(), 500, { masques: ['Chance Shard'] }), /Chance Shard/)
})

test('affiche tout ce qui est caché dans les familles demandées', () => {
  const source = levels()
  const hidden = state => ['', block(state, '$type->verisium $tier->any', ['BaseType == "Verisium"', ...(state === 'Show' ? ['PlayAlertSound 2 300'] : [])]), block(state, '$type->gems->uncut $tier->otherskilleg', ['AreaLevel >= 65', 'BaseType "Uncut Skill Gem"', 'SetFontSize 35']), block('Hide', '$type->gems->uncut $tier->exhide', ['BaseType "Uncut Skill Gem"', 'SetFontSize 18']), ''].join('\n\n')
  source[6] += hidden('Hide')
  source[5] += hidden('Show')
  const text = build(source, 500, { affiches: { types: ['verisium', 'gems'], volume: 50 } })
  assert.match(text, /\nShow # .*verisium \$tier->any !style\n\tBaseType == "Verisium"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /\nShow # .*otherskilleg !style\n\tAreaLevel >= 65\n\tBaseType "Uncut Skill Gem"\n\tSetFontSize 35\n/)
  assert.doesNotMatch(text, /^Hide.*type->(verisium|gems)/m)
  assert.match(build(source, 500), /^Hide.*type->verisium/m)
  assert.throws(() => build(source, 500, { affiches: { types: ['gem'] } }), /type gem/)
  const lines = differences(source[6], text)
  assert.ok(lines.includes('AFFICHE muet, gems->uncut otherskilleg : Uncut Skill Gem'))
  assert.ok(lines.includes('AFFICHE volume 50, verisium any : Verisium'))
})

test('affiche une base cachée sans montrer les autres du bloc', () => {
  const source = levels()
  const uniques = (state, style) => `\n${block(state, '$type->uniques $tier->t3', ['Rarity Unique', 'BaseType == "Altar Robe" "Seal Relic"', ...style])}\n`
  source[6] += uniques('Hide', [])
  source[5] += uniques('Show', ['PlayAlertSound 3 300'])
  const text = build(source, 500, { affiches: { bases: ['Seal Relic'], volume: 50 } })
  assert.match(text, /\nShow # .*uniques \$tier->t3 !style\n\tRarity Unique\n\tBaseType == "Seal Relic"\n\tPlayAlertSound 3 50\n\nHide # .*uniques \$tier->t3 !style\n\tRarity Unique\n\tBaseType == "Altar Robe"\n/)
  assert.throws(() => build(source, 500, { affiches: { bases: ['Faute'] } }), /base Faute/)
})

test('un objet qui change de palier n est ni masqué ni affiché', () => {
  const rule = (tier, volume) => `Show # $type->currency $tier->${tier}\n\tBaseType == "Vaal Orb"\n\tPlayAlertSound 2 ${volume}\n`
  assert.deepStrictEqual(differences(rule('b', 300), rule('c', 50)), ['DEPLACE volume 300 vers 50, currency b vers currency c : Vaal Orb'])
  assert.deepStrictEqual(differences(rule('b', 50), rule('c', 50)), ['DEPLACE, currency b vers currency c : Vaal Orb'])
})

test('retire l en-tête en ligne et accepte les fins de ligne Windows', () => {
  const source = levels()
  source[6] = `#Online Item Filter\n#name:NeverSink-6\n${source[6]}`.replace(/\n/g, '\r\n')
  const text = build(source, 500)
  assert.ok(text.startsWith('#='))
  assert.doesNotMatch(text, /Online Item Filter|\r/)
})

test('refuse un format inattendu', () => {
  const sansGold = levels()
  sansGold[6] = sansGold[6].replace(/stack1/g, 'autre')
  assert.throws(() => build(sansGold, 500), /gold/)
  const sansCurrency = levels()
  sansCurrency[6] = filter(6, gold('#Show'))
  assert.throws(() => build(sansCurrency, 500), /currency/)
  const sansStyle = levels()
  for (const level of [5, 4, 1]) sansStyle[level] = sansStyle[level].replace(/supplieslow/g, 'autre')
  assert.throws(() => build(sansStyle, 500), /supplieslow/)
  const sansRune = levels()
  sansRune[6] = sansRune[6].replace(/Greater /g, '')
  assert.throws(() => build(sansRune, 500), /Greater Rune/)
  const autreType = levels()
  autreType[6] += '\nHide # $type->nouveau $tier->x\n\tClass == "Stackable Currency"\n'
  assert.throws(() => build(autreType, 500), /cachée/)
})

test('prend la copie la plus récente', () => {
  const local = { text: 'local', date: new Date('2026-12-26T17:00:00Z') }
  const github = { text: 'github', date: new Date('2026-12-25T18:00:00Z') }
  assert.strictEqual(newest(local, github).text, 'local')
  assert.strictEqual(newest({ ...local, date: new Date('2026-12-18') }, github).text, 'github')
  assert.strictEqual(newest(undefined, github).text, 'github')
})

test('liste les objets masqués, affichés et changés de volume par rapport à NeverSink', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->c\n\tBaseType == "Chance Shard" "Orb of Alchemy"\n\tPlayAlertSound 2 300\n\nShow # $type->currency->splinter $tier->t4\n\tStackSize >= 2\n\tBaseType == "Breach Splinter"\n\tPlayAlertSound 2 100\n'
  const text = build(source, 500, { paliers: { c: 50, d: 0, t4: 40 }, volumes: { 'Exalted Orb': 60 }, masques: ['Chance Shard', 'Scroll of Wisdom'] })
  assert.deepStrictEqual(differences(source[6], text), [
    'MASQUE, currency c : Chance Shard',
    'AFFICHE muet, currency->omen d : Omen of Gambling',
    'AFFICHE muet, gold stack1, StackSize >= 500 : Gold',
    'AFFICHE muet, sockets->general d : Greater Iron Rune, Greater Storm Rune',
    'AFFICHE volume 60, currency d : Exalted Orb',
    'VOLUME 100 vers 40, currency->splinter t4, StackSize >= 2 : Breach Splinter',
    'VOLUME 300 vers 50, currency c : Orb of Alchemy'
  ])
  assert.deepStrictEqual(differences(source[6], source[6]), [])
})

const tempGame = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'poe-filtre-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.mkdirSync(path.join(dir, 'OnlineFilters'))
  return dir
}

test('reconnaît les copies locales par leur niveau et ignore les autres filtres', t => {
  const dir = tempGame(t)
  fs.writeFileSync(path.join(dir, 'OnlineFilters', 'abc'), `#lastUpdate:2026-12-26T17:23:58Z\n${levels()[6]}`)
  fs.writeFileSync(path.join(dir, 'OnlineFilters', 'def'), 'Show\n')
  const local = readLocal(dir)
  assert.deepStrictEqual(Object.keys(local), ['6'])
  assert.strictEqual(local[6].date.toISOString(), '2026-12-26T17:23:58.000Z')
})

const settings = { nom: 'Amaroke - Custom', goldMinimum: 500 }
const remote = async () => Object.fromEntries(Object.entries(levels()).map(([level, text]) => [level, { text, date: new Date('2026-12-25') }]))

test('vérifie sans écrire, écrit, puis se dit à jour', async t => {
  const dir = tempGame(t)
  const file = path.join(dir, 'Amaroke - Custom.filter')
  assert.strictEqual((await update({ dir, settings, checkOnly: true, remote })).etat, 'A CHANGER')
  assert.ok(!fs.existsSync(file))
  assert.strictEqual((await update({ dir, settings, remote })).etat, 'APPLIQUE')
  assert.ok(fs.existsSync(file))
  assert.strictEqual((await update({ dir, settings, checkOnly: true, remote })).etat, 'A JOUR')
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['Amaroke - Custom.filter', 'OnlineFilters'])
})

test('dit ce qui a changé depuis le dernier filtre', async t => {
  const dir = tempGame(t)
  const run = options => update({ dir, settings: { ...settings, ...options }, remote })
  assert.deepStrictEqual((await run()).lignes, ['nouveau filtre'])
  assert.deepStrictEqual((await run()).lignes, [])
  assert.deepStrictEqual((await update({ dir, settings: { ...settings, masques: ['Scroll of Wisdom'] }, checkOnly: true, remote })).lignes, ['MASQUE, currency supplieslow : Scroll of Wisdom'])
  assert.deepStrictEqual((await run({ masques: ['Scroll of Wisdom'] })).lignes, ['MASQUE, currency supplieslow : Scroll of Wisdom'])
  assert.deepStrictEqual((await run()).lignes, ['AFFICHE muet, currency supplieslow : Scroll of Wisdom'])
  assert.deepStrictEqual((await run({ goldMinimum: 800 })).lignes, ['SEUIL StackSize >= 500 vers StackSize >= 800, gold stack1 : Gold'])
})

test('compare à la copie NeverSink la plus récente sans rien écrire', async t => {
  const dir = tempGame(t)
  const lines = await compare({ dir, settings, remote })
  assert.ok(lines.includes('AFFICHE muet, gold stack1, StackSize >= 500 : Gold'))
  assert.deepStrictEqual(fs.readdirSync(dir), ['OnlineFilters'])
})

test('garde l ancien filtre si GitHub échoue', async t => {
  const dir = tempGame(t)
  const file = path.join(dir, 'Amaroke - Custom.filter')
  fs.writeFileSync(file, 'ancien')
  await assert.rejects(update({ dir, settings, remote: async () => { throw new Error('GitHub injoignable') } }), /injoignable/)
  assert.strictEqual(fs.readFileSync(file, 'utf8'), 'ancien')
})

test('garde une copie identique dans le repo et la recrée si elle manque', async t => {
  const dir = tempGame(t)
  const copyDir = path.join(dir, 'repo', 'filtres')
  const copy = path.join(copyDir, 'Amaroke - Custom.filter')
  assert.strictEqual((await update({ dir, copyDir, settings, remote })).etat, 'APPLIQUE')
  assert.strictEqual(fs.readFileSync(copy, 'utf8'), fs.readFileSync(path.join(dir, 'Amaroke - Custom.filter'), 'utf8'))
  fs.rmSync(copy)
  assert.strictEqual((await update({ dir, copyDir, settings, checkOnly: true, remote })).etat, 'A CHANGER')
  assert.strictEqual((await update({ dir, copyDir, settings, remote })).etat, 'APPLIQUE')
  assert.ok(fs.existsSync(copy))
})
