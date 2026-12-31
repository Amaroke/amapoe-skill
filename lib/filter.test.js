const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { build, compare, differences, newest, prepare, readLocal } = require('./filter.js')

const HEAD = level => `#${'='.repeat(20)}\n# NeverSink's Indepth Loot Filter - for Path of Exile 2\n#${'='.repeat(20)}\n# TYPE:     ${level}-NAME\n\n`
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

test('shows hidden currencies with the style of the strictest level that shows them', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # %D5 \$type->currency \$tier->d !style\n\tClass == "Stackable Currency"\n\tBaseType == "Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 300\n/)
  assert.match(text, /\nShow # %H1 .*supplieslow !style\n\tClass.*\n\tBaseType == "Scroll of Wisdom"\n\tSetFontSize 36\n/)
  assert.match(text, /\nShow # .*omen \$tier->d !style\n\tClass == "Omen"\n\tBaseType.*\n\tPlayEffect White\n/)
})

test('leaves no hidden currency and keeps the rest of level 6', () => {
  const text = build(levels(), 500)
  assert.doesNotMatch(text, /^Hide.*\$type->currency/m)
  assert.match(text, /^Hide # \$type->sockets->general/m)
  assert.match(text, /^Show # \$type->currency \$tier->restex/m)
})

test('shows Greater Runes and keeps the other runes hidden', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Greater Iron Rune" "Greater Storm Rune"\n\tSetFontSize 42\n\tPlayEffect White\n/)
  assert.match(text, /\nHide # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Ancient Rune of Decay"\n\tSetFontSize 40\n/)
  assert.match(text, /\nHide # .*sockets->general \$tier->exhide !style\n\tClass == "Augment"\n\tBaseType == "Iron Rune"\n/)
})

test('shows gold from the threshold and hides the rest', () => {
  const text = build(levels(), 500)
  assert.match(text, /\nShow # .*gold \$tier->stack1 !style\n\tStackSize >= 500\n\tBaseType == "Gold"\n\tPlayEffect Orange Temp\n/)
  assert.match(text, /\tStackSize >= 2000\n/)
  assert.match(text, /^Hide # .*gold \$tier->any/m)
})

test('lowers the volume of a single base and keeps the others', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->b\n\tBaseType == "Chaos Orb" "Vaal Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n'
  const text = build(source, 500, { volumes: { 'Vaal Orb': 100 } })
  assert.match(text, /\nShow # .*tier->b\n\tBaseType == "Vaal Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 100\n\nShow # .*tier->b\n\tBaseType == "Chaos Orb"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n/)
  assert.throws(() => build(levels(), 500, { volumes: { 'Vaal Orb': 100 } }), /Vaal Orb/)
})

test('sets the volume by tier without touching other sounds or per-item volumes', () => {
  const source = levels()
  source[6] += [
    '',
    block('Show', '$type->sockets->general $tier->c', ['BaseType == "Cat Idol"', 'PlayAlertSound 2 300']),
    block('Show', '$type->specialcurrency->wombgifts $tier->c', ['BaseType == "Ornate Wombgift"', 'PlayAlertSound 2 300']),
    block('Show', '$type->currency->splinter $tier->t4', ['BaseType == "Breach Splinter"', 'PlayAlertSound 2 100']),
    block('Show', '$type->gems->lineage $tier->c', ['BaseType == "Heft"', 'PlayAlertSound 3 300']),
    ''
  ].join('\n\n')
  const text = build(source, 500, { tiers: { c: 50, d: 0, t4: 40 }, volumes: { 'Exalted Orb': 60 } })
  assert.match(text, /"Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 60\n/)
  assert.match(text, /"Cat Idol"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /"Ornate Wombgift"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /"Breach Splinter"\n\tPlayAlertSound 2 40\n/)
  assert.match(text, /"Heft"\n\tPlayAlertSound 3 300\n/)
  assert.match(build(levels(), 500, { tiers: { d: 0 } }), /"Exalted Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 0\n/)
  assert.throws(() => build(levels(), 500, { tiers: { z: 50 } }), /tier z/)
})

test('hides the requested bases and keeps the others of the same block', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->c\n\tClass == "Stackable Currency"\n\tBaseType == "Chance Shard" "Orb of Alchemy"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n\tMinimapIcon 1 Yellow Circle\n'
  const text = build(source, 500, { hidden: ['Scroll of Wisdom', 'Chance Shard'] })
  assert.match(text, /\nHide # .*supplieslow !style\n\tClass.*\n\tBaseType == "Scroll of Wisdom"\n\tSetFontSize 36\n/)
  assert.match(text, /\nHide # .*tier->c\n\tClass.*\n\tBaseType == "Chance Shard"\n\tSetFontSize 42\n\nShow # .*tier->c\n\tClass.*\n\tBaseType == "Orb of Alchemy"\n\tSetFontSize 42\n\tPlayAlertSound 2 300\n\tMinimapIcon/)
  assert.doesNotMatch(text, /^Show.*\n(\t.*\n)*\tBaseType.*"(Scroll of Wisdom|Chance Shard)"/m)
  assert.throws(() => build(levels(), 500, { hidden: ['Chance Shard'] }), /Chance Shard/)
})

test('hides trial keys, even when NeverSink already hides some of them', () => {
  const source = levels()
  source[6] += [
    '',
    block('Show', '$type->miscmapitemsextra $tier->trialkeyultimatumreward', ['Rarity Magic Rare Unique', 'BaseType == "Inscribed Ultimatum"', 'PlayAlertSound 1 300', 'MinimapIcon 0 Red Hexagon']),
    block('Hide', '$type->miscmapitemsextra $tier->trialkeyultimatumlow', ['BaseType == "Inscribed Ultimatum"']),
    block('Hide', '$type->miscmapitemsextra $tier->trialkeysanctum1', ['BaseType == "Djinn Barya"']),
    block('Show', '$type->miscmapitemsextra $tier->relickeyssafe', ['Class == "Vault Keys"', 'PlayAlertSound 6 300']),
    ''
  ].join('\n\n')
  const text = build(source, 500, { hidden: ['Inscribed Ultimatum', 'Djinn Barya'] })
  assert.match(text, /\nHide # .*trialkeyultimatumreward !style\n\tRarity Magic Rare Unique\n\tBaseType == "Inscribed Ultimatum"\n\n/)
  assert.doesNotMatch(text, /^Show.*trialkey/m)
  assert.match(text, /\nShow # .*relickeyssafe !style\n\tClass == "Vault Keys"\n\tPlayAlertSound 6 300\n/)
  assert.throws(() => build(source, 500, { hidden: ['Typo Barya'] }), /Typo Barya/)
})

test('shows everything hidden in the requested types', () => {
  const source = levels()
  const hidden = state => ['', block(state, '$type->verisium $tier->any', ['BaseType == "Verisium"', ...(state === 'Show' ? ['PlayAlertSound 2 300'] : [])]), block(state, '$type->gems->uncut $tier->otherskilleg', ['AreaLevel >= 65', 'BaseType "Uncut Skill Gem"', 'SetFontSize 35']), block('Hide', '$type->gems->uncut $tier->exhide', ['BaseType "Uncut Skill Gem"', 'SetFontSize 18']), ''].join('\n\n')
  source[6] += hidden('Hide')
  source[5] += hidden('Show')
  const text = build(source, 500, { shown: { types: ['verisium', 'gems'], volume: 50 } })
  assert.match(text, /\nShow # .*verisium \$tier->any !style\n\tBaseType == "Verisium"\n\tPlayAlertSound 2 50\n/)
  assert.match(text, /\nShow # .*otherskilleg !style\n\tAreaLevel >= 65\n\tBaseType "Uncut Skill Gem"\n\tSetFontSize 35\n/)
  assert.doesNotMatch(text, /^Hide.*type->(verisium|gems)/m)
  assert.match(build(source, 500), /^Hide.*type->verisium/m)
  assert.throws(() => build(source, 500, { shown: { types: ['gem'] } }), /type gem/)
  const lines = differences(source[6], text)
  assert.ok(lines.includes('SHOWN silent, gems->uncut otherskilleg: Uncut Skill Gem'))
  assert.ok(lines.includes('SHOWN volume 50, verisium any: Verisium'))
})

test('hides uncut skill and spirit gems below the minimum level', () => {
  const source = levels()
  const gems = state => ['',
    block('Show', '$type->gems->uncut $tier->skill20', ['GemLevel >= 20', 'BaseType "Uncut Skill Gem"', 'PlayAlertSound 6 300']),
    block('Show', '$type->gems->uncut $tier->spirit19', ['GemLevel 19', 'BaseType "Uncut Spirit Gem"', 'PlayAlertSound 2 300']),
    block('Show', '$type->gems->uncut $tier->spirit18', ['GemLevel 18', 'BaseType "Uncut Spirit Gem"', 'PlayAlertSound 2 300']),
    block(state, '$type->gems->uncut $tier->otherskilleg', ['BaseType "Uncut Skill Gem"', 'SetFontSize 35']),
    block(state, '$type->gems->uncut $tier->othersupporteg', ['BaseType "Uncut Support Gem"', 'SetFontSize 35']),
    block('Hide', '$type->gems->uncut $tier->exhide', ['BaseType "Uncut Skill Gem" "Uncut Spirit Gem" "Uncut Support Gem"', 'SetFontSize 18']), ''].join('\n\n')
  source[6] += gems('Hide')
  source[5] += gems('Show')
  const shown = { types: ['gems'] }
  const text = build(source, 500, { shown, gemMinimum: 19 })
  assert.match(text, /\nShow # .*skill20 !style\n\tGemLevel >= 20\n/)
  assert.match(text, /\nShow # .*spirit19 !style\n\tGemLevel 19\n/)
  assert.match(text, /\nHide # .*spirit18 !style\n\tGemLevel 18\n\tBaseType "Uncut Spirit Gem"\n\n/)
  assert.match(text, /\nShow # .*otherskilleg !style\n\tGemLevel >= 19\n\tBaseType "Uncut Skill Gem"\n/)
  assert.match(text, /\nShow # .*othersupporteg !style\n\tBaseType "Uncut Support Gem"\n/)
  assert.match(text, /\nHide # .*uncut \$tier->exhide !style\n/)
  assert.deepStrictEqual(differences(build(source, 500, { shown }), text), [
    'HIDDEN, gems->uncut spirit18, GemLevel 18: Uncut Spirit Gem',
    'THRESHOLD none to GemLevel >= 19, gems->uncut otherskilleg: Uncut Skill Gem'
  ])
  assert.throws(() => build(levels(), 500, { gemMinimum: 19 }), /uncut gem/)
})

test('shows a hidden base without showing the others of the block', () => {
  const source = levels()
  const uniques = (state, style) => `\n${block(state, '$type->uniques $tier->t3', ['Rarity Unique', 'BaseType == "Altar Robe" "Seal Relic"', ...style])}\n`
  source[6] += uniques('Hide', [])
  source[5] += uniques('Show', ['PlayAlertSound 3 300'])
  const text = build(source, 500, { shown: { bases: ['Seal Relic'], volume: 50 } })
  assert.match(text, /\nShow # .*uniques \$tier->t3 !style\n\tRarity Unique\n\tBaseType == "Seal Relic"\n\tPlayAlertSound 3 50\n\nHide # .*uniques \$tier->t3 !style\n\tRarity Unique\n\tBaseType == "Altar Robe"\n/)
  assert.throws(() => build(source, 500, { shown: { bases: ['Typo'] } }), /base Typo/)
})

test('keeps the currency, runes and gold of NeverSink when asked', () => {
  const source = levels()
  const text = build(source, null, { allCurrency: false })
  assert.strictEqual(text, source[6])
  assert.deepStrictEqual(differences(source[6], text), [])
})

test('shows a single currency without showing the others of the tier', () => {
  const source = levels()
  for (const level of [6, 5]) source[level] = source[level].replace(/"Exalted Orb"/g, '"Exalted Orb" "Regal Orb"')
  const text = build(source, null, { allCurrency: false, shown: { bases: ['Regal Orb'], volume: 0 } })
  assert.match(text, /\nShow # .*currency \$tier->d !style\n\tClass.*\n\tBaseType == "Regal Orb"\n\tSetFontSize 41\n\tPlayAlertSound 2 0\n\nHide # .*currency \$tier->d !style\n\tClass.*\n\tBaseType == "Exalted Orb"\n/)
  assert.match(text, /\nHide # .*currency \$tier->exhide/)
  assert.match(build(source, 500, { shown: { bases: ['Regal Orb'], volume: 0 } }), /\nShow # .*currency \$tier->d !style\n\tClass.*\n\tBaseType == "Exalted Orb" "Regal Orb"\n/)
})

test('shows a single rune without showing the others of the tier', () => {
  const text = build(levels(), null, { allCurrency: false, shown: { bases: ['Greater Iron Rune'] } })
  assert.match(text, /\nShow # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Greater Iron Rune"\n\tSetFontSize 42\n\tPlayEffect White\n\nHide # .*sockets->general \$tier->d !style\n\tClass == "Augment"\n\tBaseType == "Ancient Rune of Decay" "Greater Storm Rune"\n/)
  assert.match(text, /\nHide # .*sockets->general \$tier->exhide !style\n\tClass == "Augment"\n\tBaseType == "Greater Iron Rune" "Iron Rune"\n/)
})

test('gives a sound to a base shown with a volume when its style has none', () => {
  const text = build(levels(), null, { allCurrency: false, shown: { bases: ['Greater Iron Rune'], volume: 40 } })
  assert.match(text, /\n\tBaseType == "Greater Iron Rune"\n\tSetFontSize 42\n\tPlayEffect White\n\tPlayAlertSound 2 40\n/)
  assert.doesNotMatch(build(levels(), null, { allCurrency: false, shown: { bases: ['Greater Iron Rune'], volume: 0 } }), /"Greater Iron Rune"\n\tSetFontSize 42\n\tPlayEffect White\n\tPlayAlertSound/)
})

const gear = ['',
  block('Show', '$type->ut->rare $tier->gear5a', ['Rarity Rare', 'BaseType == "Greatsword" "Dark Blade"', 'PlayAlertSound 3 300', 'MinimapIcon 1 Yellow Diamond']),
  block('Show', '$type->ut->rare $tier->gear5b', ['Rarity Rare', 'BaseType == "Vaal Mitts" "Warbow"', 'PlayAlertSound 3 300', 'MinimapIcon 1 Yellow Diamond']),
  block('#Show', '$type->ut->rare $tier->gear5c', ['Rarity Rare', 'PlayAlertSound 3 300']),
  block('Show', '$type->ut->magic $tier->gear5a', ['Rarity Magic', 'BaseType == "Greatsword"', 'PlayAlertSound 3 300']), ''].join('\n\n')

test('hides whole NeverSink rules', () => {
  const source = levels()
  source[6] += gear
  const text = build(source, 500, { hiddenRules: ['ut->rare gear5b', 'ut->rare gear5c'] })
  assert.match(text, /\nHide # .*gear5b !style\n\tRarity Rare\n\tBaseType == "Vaal Mitts" "Warbow"\n\n/)
  assert.match(text, /\nShow # .*rare \$tier->gear5a !style\n/)
  assert.throws(() => build(source, 500, { hiddenRules: ['ut->rare typo'] }), /rule ut->rare typo/)
})

test('disables NeverSink rules, so that the next ones decide', () => {
  const source = levels()
  source[6] += gear
  const text = build(source, 500, { disabledRules: ['ut->rare gear5b'] })
  assert.match(text, /\n#Show # .*gear5b !style\n#\tRarity Rare\n#\tBaseType == "Vaal Mitts" "Warbow"\n/)
  assert.throws(() => build(source, 500, { disabledRules: ['ut->rare typo'] }), /rule ut->rare typo/)
})

test('replaces the bases of a NeverSink rule', () => {
  const source = levels()
  source[6] += gear
  const bases = ['Greatsword', 'Vaal Mitts']
  const text = build(source, 500, { onlyBases: [{ rules: ['ut->rare gear5a', 'ut->magic gear5a'], bases }] })
  assert.match(text, /rare \$tier->gear5a !style\n\tRarity Rare\n\tBaseType == "Greatsword" "Vaal Mitts"\n\tPlayAlertSound 3 300\n/)
  assert.match(text, /magic \$tier->gear5a !style\n\tRarity Magic\n\tBaseType == "Greatsword" "Vaal Mitts"\n/)
  assert.throws(() => build(source, 500, { onlyBases: [{ rules: ['ut->rare typo'], bases }] }), /rule ut->rare typo/)
})

test('sets the volume of a type, then of a single rule', () => {
  const source = levels()
  source[6] += gear
  const text = build(source, 500, { sounds: { ut: 100, 'ut->rare gear5b': 50 } })
  assert.match(text, /rare \$tier->gear5a !style\n(\t.*\n)*\tPlayAlertSound 3 100\n/)
  assert.match(text, /rare \$tier->gear5b !style\n(\t.*\n)*\tPlayAlertSound 3 50\n/)
  assert.match(text, /magic \$tier->gear5a !style\n(\t.*\n)*\tPlayAlertSound 3 100\n/)
  assert.throws(() => build(source, 500, { sounds: { typo: 50 } }), /no sound for typo/)
})

test('a null volume turns a default off', () => {
  const settings = { tiers: { z: null }, sounds: { typo: null }, volumes: { Typo: null } }
  assert.strictEqual(build(levels(), 500, settings), build(levels(), 500))
})

test('hides a unique by its base without touching the other items of that base', () => {
  const source = levels()
  source[6] += ['',
    block('Show', '$type->ut->rare $tier->j5b', ['Rarity Rare', 'BaseType == "Pearl Ring"', 'PlayAlertSound 3 300']),
    block('Show', '$type->uniques $tier->t2', ['Rarity Unique', 'BaseType == "Greatbow" "Pearl Ring"', 'PlayAlertSound 1 300']), ''].join('\n\n')
  const text = build(source, 500, { hidden: ['Pearl Ring'] })
  assert.match(text, /\nHide # .*uniques \$tier->t2 !style\n\tRarity Unique\n\tBaseType == "Pearl Ring"\n\nShow # .*uniques \$tier->t2 !style\n\tRarity Unique\n\tBaseType == "Greatbow"\n/)
  assert.match(text, /\nShow # .*rare \$tier->j5b !style\n\tRarity Rare\n\tBaseType == "Pearl Ring"\n/)
})

test('an item that changes tier is neither hidden nor shown', () => {
  const rule = (tier, volume) => `Show # $type->currency $tier->${tier}\n\tBaseType == "Vaal Orb"\n\tPlayAlertSound 2 ${volume}\n`
  assert.deepStrictEqual(differences(rule('b', 300), rule('c', 50)), ['MOVED volume 300 to 50, currency b to currency c: Vaal Orb'])
  assert.deepStrictEqual(differences(rule('b', 50), rule('c', 50)), ['MOVED, currency b to currency c: Vaal Orb'])
})

test('removes the online header and accepts Windows line endings', () => {
  const source = levels()
  source[6] = `#Online Item Filter\n#name:NeverSink-6\n${source[6]}`.replace(/\n/g, '\r\n')
  const text = build(source, 500)
  assert.ok(text.startsWith('#='))
  assert.doesNotMatch(text, /Online Item Filter|\r/)
})

test('rejects an unexpected format', () => {
  const noGold = levels()
  noGold[6] = noGold[6].replace(/stack1/g, 'other')
  assert.throws(() => build(noGold, 500), /gold/)
  const noCurrency = levels()
  noCurrency[6] = filter(6, gold('#Show'))
  assert.throws(() => build(noCurrency, 500), /currency/)
  const noStyle = levels()
  for (const level of [5, 4, 1]) noStyle[level] = noStyle[level].replace(/supplieslow/g, 'other')
  assert.throws(() => build(noStyle, 500), /supplieslow/)
  const noRune = levels()
  noRune[6] = noRune[6].replace(/Greater /g, '')
  assert.throws(() => build(noRune, 500), /Greater Rune/)
  const otherType = levels()
  otherType[6] += '\nHide # $type->new $tier->x\n\tClass == "Stackable Currency"\n'
  assert.throws(() => build(otherType, 500), /still hidden/)
})

test('takes the most recent copy', () => {
  const local = { text: 'local', date: new Date('2026-12-26T17:00:00Z') }
  const github = { text: 'github', date: new Date('2026-12-25T18:00:00Z') }
  assert.strictEqual(newest(local, github).text, 'local')
  assert.strictEqual(newest({ ...local, date: new Date('2026-12-18') }, github).text, 'github')
  assert.strictEqual(newest(undefined, github).text, 'github')
})

test('lists items hidden, shown and changed in volume compared with NeverSink', () => {
  const source = levels()
  source[6] += '\nShow # $type->currency $tier->c\n\tBaseType == "Chance Shard" "Orb of Alchemy"\n\tPlayAlertSound 2 300\n\nShow # $type->currency->splinter $tier->t4\n\tStackSize >= 2\n\tBaseType == "Breach Splinter"\n\tPlayAlertSound 2 100\n'
  const text = build(source, 500, { tiers: { c: 50, d: 0, t4: 40 }, volumes: { 'Exalted Orb': 60 }, hidden: ['Chance Shard', 'Scroll of Wisdom'] })
  assert.deepStrictEqual(differences(source[6], text), [
    'HIDDEN, currency c: Chance Shard',
    'SHOWN silent, currency->omen d: Omen of Gambling',
    'SHOWN silent, gold stack1, StackSize >= 500: Gold',
    'SHOWN silent, sockets->general d: Greater Iron Rune, Greater Storm Rune',
    'SHOWN volume 60, currency d: Exalted Orb',
    'VOLUME 100 to 40, currency->splinter t4, StackSize >= 2: Breach Splinter',
    'VOLUME 300 to 50, currency c: Orb of Alchemy'
  ])
  assert.deepStrictEqual(differences(source[6], source[6]), [])
})

const tempGame = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'poe-filter-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.mkdirSync(path.join(dir, 'OnlineFilters'))
  return dir
}

test('recognises local copies by their level and ignored other filters', t => {
  const dir = tempGame(t)
  fs.writeFileSync(path.join(dir, 'OnlineFilters', 'abc'), `#lastUpdate:2026-12-26T17:23:58Z\n${levels()[6]}`)
  fs.writeFileSync(path.join(dir, 'OnlineFilters', 'def'), 'Show\n')
  const local = readLocal(dir)
  assert.deepStrictEqual(Object.keys(local), ['6'])
  assert.strictEqual(local[6].date.toISOString(), '2026-12-26T17:23:58.000Z')
})

const update = async ({ checkOnly, ...options }) => {
  const { status, lines, write } = await prepare(options)
  if (checkOnly || status === 'UP TO DATE') return { status, lines }
  write()
  return { status: 'APPLIED', lines }
}
const settings = { name: 'My Filter', goldMinimum: 500 }
const remote = async () => Object.fromEntries(Object.entries(levels()).map(([level, text]) => [level, { text, date: new Date('2026-12-25') }]))

test('checks without writing, writes, then reports up to date', async t => {
  const dir = tempGame(t)
  const file = path.join(dir, 'My Filter.filter')
  assert.strictEqual((await update({ dir, settings, checkOnly: true, remote })).status, 'TO CHANGE')
  assert.ok(!fs.existsSync(file))
  assert.strictEqual((await update({ dir, settings, remote })).status, 'APPLIED')
  assert.ok(fs.existsSync(file))
  assert.strictEqual((await update({ dir, settings, checkOnly: true, remote })).status, 'UP TO DATE')
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['My Filter.filter', 'OnlineFilters'])
})

test('says what changed since the last filter', async t => {
  const dir = tempGame(t)
  const run = options => update({ dir, settings: { ...settings, ...options }, remote })
  assert.deepStrictEqual((await run()).lines, ['new filter'])
  assert.deepStrictEqual((await run()).lines, [])
  assert.deepStrictEqual((await update({ dir, settings: { ...settings, hidden: ['Scroll of Wisdom'] }, checkOnly: true, remote })).lines, ['HIDDEN, currency supplieslow: Scroll of Wisdom'])
  assert.deepStrictEqual((await run({ hidden: ['Scroll of Wisdom'] })).lines, ['HIDDEN, currency supplieslow: Scroll of Wisdom'])
  assert.deepStrictEqual((await run()).lines, ['SHOWN silent, currency supplieslow: Scroll of Wisdom'])
  assert.deepStrictEqual((await run({ goldMinimum: 800 })).lines, ['THRESHOLD StackSize >= 500 to StackSize >= 800, gold stack1: Gold'])
})

test('compares with the latest NeverSink copy without writing', async t => {
  const dir = tempGame(t)
  const lines = await compare({ dir, settings, remote })
  assert.ok(lines.includes('SHOWN silent, gold stack1, StackSize >= 500: Gold'))
  assert.deepStrictEqual(fs.readdirSync(dir), ['OnlineFilters'])
})

test('keeps the old filter when GitHub fails', async t => {
  const dir = tempGame(t)
  const file = path.join(dir, 'My Filter.filter')
  fs.writeFileSync(file, 'old')
  await assert.rejects(update({ dir, settings, remote: async () => { throw new Error('GitHub unreachable') } }), /unreachable/)
  assert.strictEqual(fs.readFileSync(file, 'utf8'), 'old')
})
