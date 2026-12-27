const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

test('the marketplace offers the plugin of this repo', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
  const { plugins } = JSON.parse(read('.claude-plugin/marketplace.json'))
  assert.deepStrictEqual(plugins.map(({ name, source }) => [name, source]), [[plugin.name, './']])
})

test('the skill names its folders, and every script it runs exists', () => {
  assert.ok(read('skills/poe/SKILL.md').includes('${CLAUDE_PLUGIN_ROOT}'))
  for (const file of fs.readdirSync(path.join(root, 'skills/poe')))
    for (const [, script] of read(`skills/poe/${file}`).matchAll(/node (lib\/[\w-]+\.js)/g)) assert.ok(fs.existsSync(path.join(root, script)), `${file}: ${script}`)
})
