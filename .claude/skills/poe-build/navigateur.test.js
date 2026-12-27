const test = require('node:test')
const assert = require('node:assert')
const http = require('node:http')
const zlib = require('node:zlib')
const { codeUrl, readCharacter, readPage } = require('./navigateur.js')

const xml = `<PathOfBuilding2><Build level="93" className="Witch" ascendClassName="Lich"><PlayerStat stat="Life" value="1500"/></Build>
<Tree><Spec nodes="52,59" treeVersion="1_0"></Spec></Tree><Items><Item id="1">
Rarity: RARE
Test Loop
Ruby Ring
{range:1}+(80-99) to maximum Life
</Item><Slot name="Ring 1" itemId="1"/><Slot name="Ring 2" itemId="0"/></Items></PathOfBuilding2>`
const code = zlib.deflateSync(Buffer.from(xml)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')

const serve = async html => {
  const server = http.createServer((_, response) => response.setHeader('Content-Type', 'text/html; charset=utf-8').end(html)).listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }
}

test("trouve l'export d'un lien de profil ou de builds", () => {
  const expected = 'https://poe.ninja/poe2/pob/raw/profile/code/Account_-1234/ligue/Perso'
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/profile/Account_-1234/ligue/character/Perso'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/fr/poe2/profile/Account_-1234/ligue/character/Perso?tab=1'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/builds/ligue/character/Account_-1234/Perso#i=0'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/builds/ligue/character/c-1/%E6%B5%B7'), 'https://poe.ninja/poe2/pob/raw/profile/code/c-1/ligue/%E6%B5%B7')
  assert.throws(() => codeUrl('https://exemple.com/poe2/profile/c/l/character/p'), /poe\.ninja/)
  assert.throws(() => codeUrl('https://poe.ninja/poe2/builds/ligue'), /poe\.ninja/)
})

test('lit un perso depuis son export', async () => {
  const asked = []
  const result = await readCharacter('https://poe.ninja/poe2/profile/c-1/ligue/character/Perso', { download: async url => {
    asked.push(url)
    return new Response(code)
  } })
  assert.deepStrictEqual(asked, ['https://poe.ninja/poe2/pob/raw/profile/code/c-1/ligue/Perso'])
  assert.deepStrictEqual(result.build, { level: 93, class: 'Witch', ascendancy: 'Lich' })
  assert.strictEqual(result.stats.Life, 1500)
  assert.strictEqual(result.tree.nodes, '52,59')
  assert.deepStrictEqual(result.empty, ['Ring 2'])
  assert.ok(result.items[0].lines.includes('+99 to maximum Life'))
})

test('refuse un perso introuvable ou une réponse illisible', async () => {
  const link = 'https://poe.ninja/poe2/profile/c-1/ligue/character/Perso'
  await assert.rejects(readCharacter(link, { download: async () => new Response('', { status: 404 }) }), /Perso introuvable.*404/)
  await assert.rejects(readCharacter(link, { download: async () => new Response('<html>') }), /illisible/)
})

test('explique ce que montre la page quand le code est absent', async () => {
  const page = await serve('<title>Vérification</title><p>Es-tu humain ?</p>')
  try {
    await assert.rejects(readPage(page.url, { ready: 'false', extract: 'null', headless: true, timeout: 2000 }), /Données introuvables.*Vérification/)
  } finally {
    page.close()
  }
})

test('ouvre la fenêtre réduite dans la barre des tâches', async () => {
  const page = await serve('<p>prêt</p>')
  try {
    const state = await readPage(page.url, { ready: 'document.body.innerText === "prêt"', extract: 'document.visibilityState', timeout: 10000 })
    assert.strictEqual(state, 'hidden')
  } finally {
    page.close()
  }
})
