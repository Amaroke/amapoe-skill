const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const skills = fs.readdirSync(path.join(root, 'skills'))
const list = folder => fs.readdirSync(path.join(root, folder)).map(file => `${folder}/${file}`)
const documents = [...skills.flatMap(skill => list(`skills/${skill}`)), ...list('shared')]

test('the marketplace offers the plugin of this repo', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
  const { plugins } = JSON.parse(read('.claude-plugin/marketplace.json'))
  assert.deepStrictEqual(plugins.map(({ name, source }) => [name, source]), [[plugin.name, './']])
})

test('offers one skill per part, without a general one', () => {
  assert.deepStrictEqual([...skills].sort(), ['poe-bis', 'poe-build', 'poe-filter', 'poe-progression'])
  for (const skill of skills) assert.match(read(`skills/${skill}/SKILL.md`), new RegExp(`^---\\r?\\nname: ${skill}\\r?\\n`))
})

test('only the player starts the target designer', () => {
  const manual = skills.filter(skill => /^disable-model-invocation: true/m.test(read(`skills/${skill}/SKILL.md`)))
  assert.deepStrictEqual(manual, ['poe-bis'])
})

test('no document names a removed skill', () => {
  for (const file of [...documents, 'README.md', 'CLAUDE.md']) assert.doesNotMatch(read(file), /poe-filtre|amapoe:poe(?!-)|skills\/poe\//, file)
})

test('every skill reads the shared conventions', () => {
  for (const skill of skills) assert.ok(read(`skills/${skill}/SKILL.md`).includes('${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md'), skill)
})

test('every skill names the plugin folder', () => {
  for (const skill of skills) assert.ok(read(`skills/${skill}/SKILL.md`).includes('${CLAUDE_PLUGIN_ROOT}'), skill)
})

test('every script and linked file exists', () => {
  for (const file of documents) {
    for (const [, script] of read(file).matchAll(/node (lib\/[\w-]+\.js)/g)) assert.ok(fs.existsSync(path.join(root, script)), `${file}: ${script}`)
    for (const [, link] of read(file).matchAll(/\]\((?!https?:)([^)#]+)\)/g)) assert.ok(fs.existsSync(path.join(root, path.dirname(file), link)), `${file}: ${link}`)
  }
})
