const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const skills = fs.readdirSync(path.join(root, 'skills'))
const documents = skills.flatMap(skill => fs.readdirSync(path.join(root, 'skills', skill)).map(file => `skills/${skill}/${file}`))

test('the marketplace offers the plugin of this repo', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
  const { plugins } = JSON.parse(read('.claude-plugin/marketplace.json'))
  assert.deepStrictEqual(plugins.map(({ name, source }) => [name, source]), [[plugin.name, './']])
})

test('offers the assistant, its three parts and the target designer', () => {
  assert.deepStrictEqual([...skills].sort(), ['poe', 'poe-bis', 'poe-build', 'poe-filtre', 'poe-progression'])
  for (const skill of skills) assert.match(read(`skills/${skill}/SKILL.md`), new RegExp(`^---\\r?\\nname: ${skill}\\r?\\n`))
})

test('only the player starts the target designer', () => {
  const manual = skills.filter(skill => /^disable-model-invocation: true/m.test(read(`skills/${skill}/SKILL.md`)))
  assert.deepStrictEqual(manual, ['poe-bis'])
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
