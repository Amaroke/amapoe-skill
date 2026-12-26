const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const armours = [
  { name: 'Oaksworn', category: '[CrestShield|Crest Shield]', icon: 'oak.png' },
  { name: 'Oaksworn', category: '[CrestShield|Crest Shield]', icon: 'oak.png' },
  { name: 'Crown of Thorns', category: 'Helmet', icon: 'thorns.png' },
  { name: 'Kaom\'s Roots', category: 'Boots', icon: 'roots.png' }
]

const load = async () => {
  const document = { documentElement: { innerHTML: '' } }
  const fetch = async url => ({
    ok: true,
    json: async () => url.includes('type=Ritual')
      ? { lines: [], items: [{ name: 'Omen of Gambling', image: 'gambling.png' }] }
      : { lines: url.includes('type=UniqueArmours') ? armours : [] }
  })
  const context = vm.createContext({ document, fetch, encodeURIComponent })
  await vm.runInContext(`(async () => { ${fs.readFileSync(path.join(__dirname, 'icones.js'), 'utf8')}\n globalThis.done = galerie })()`, context)
  return { galerie: context.done, document }
}

test('affiche les omens avec leur nom', async () => {
  const { galerie, document } = await load()
  assert.deepStrictEqual([...galerie('omen')], ['Omen of Gambling'])
  assert.match(document.documentElement.innerHTML, /gambling\.png/)
})

test('filtre par emplacement et retire les doublons', async () => {
  const { galerie } = await load()
  assert.deepStrictEqual([...galerie('shield')], ['Oaksworn'])
  assert.deepStrictEqual([...galerie('helmet|boots')], ['Crown of Thorns', 'Kaom\'s Roots'])
})
