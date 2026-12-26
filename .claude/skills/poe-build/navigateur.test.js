const test = require('node:test')
const assert = require('node:assert')
const http = require('node:http')
const zlib = require('node:zlib')
const { readCharacter, readPage } = require('./navigateur.js')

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

test('lit un perso dont le code arrive après le chargement', async () => {
  const page = await serve(`<input value="recherche"><script>setTimeout(() => { const i = document.createElement('input'); i.value = '${code}'; document.body.append(i) }, 700)</script>`)
  try {
    const result = await readCharacter(page.url, { headless: true, timeout: 10000 })
    assert.deepStrictEqual(result.build, { level: 93, class: 'Witch', ascendancy: 'Lich' })
    assert.strictEqual(result.stats.Life, 1500)
    assert.strictEqual(result.tree.nodes, '52,59')
    assert.deepStrictEqual(result.empty, ['Ring 2'])
    assert.ok(result.items[0].lines.includes('+99 to maximum Life'))
  } finally {
    page.close()
  }
})

test('explique ce que montre la page quand le code est absent', async () => {
  const page = await serve('<title>Vérification</title><p>Es-tu humain ?</p>')
  try {
    await assert.rejects(readCharacter(page.url, { headless: true, timeout: 2000 }), /Données introuvables.*Vérification/)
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
