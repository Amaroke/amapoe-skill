const test = require('node:test')
const assert = require('node:assert')
const http = require('node:http')
const zlib = require('node:zlib')
const { codeUrl, readCharacter, readPage } = require('./poe-ninja.js')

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

test("finds the export of a profile or builds link", () => {
  const expected = 'https://poe.ninja/poe2/pob/raw/profile/code/Account_-1234/league/Hero'
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/profile/Account_-1234/league/character/Hero'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/fr/poe2/profile/Account_-1234/league/character/Hero?tab=1'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/builds/league/character/Account_-1234/Hero#i=0'), expected)
  assert.strictEqual(codeUrl('https://poe.ninja/poe2/builds/league/character/c-1/%E6%B5%B7'), 'https://poe.ninja/poe2/pob/raw/profile/code/c-1/league/%E6%B5%B7')
  assert.throws(() => codeUrl('https://example.com/poe2/profile/c/l/character/p'), /poe\.ninja/)
  assert.throws(() => codeUrl('https://poe.ninja/poe2/builds/league'), /poe\.ninja/)
})

test('reads a character from its export', async () => {
  const asked = []
  const result = await readCharacter('https://poe.ninja/poe2/profile/c-1/league/character/Hero', { download: async url => {
    asked.push(url)
    return new Response(code)
  } })
  assert.deepStrictEqual(asked.map(url => url.split('?')[0]), ['https://poe.ninja/poe2/pob/raw/profile/code/c-1/league/Hero'])
  assert.deepStrictEqual(result.build, { level: 93, class: 'Witch', ascendancy: 'Lich' })
  assert.strictEqual(result.stats.Life, 1500)
  assert.strictEqual(result.tree.nodes, '52,59')
  assert.deepStrictEqual(result.empty, ['Ring 2'])
  assert.ok(result.items[0].lines.includes('+99 to maximum Life'))
})

test('rejects a missing character or an unreadable answer', async () => {
  const link = 'https://poe.ninja/poe2/profile/c-1/league/character/Hero'
  await assert.rejects(readCharacter(link, { download: async () => new Response('', { status: 404 }) }), /Character not found.*404/)
  await assert.rejects(readCharacter(link, { download: async () => new Response('<html>') }), /Unreadable/)
})

test('explains what the page shows when the data is missing', async () => {
  const page = await serve('<title>Checking</title><p>Are you human?</p>')
  try {
    await assert.rejects(readPage(page.url, { ready: 'false', extract: 'null', headless: true, timeout: 2000 }), /Data not found.*Checking/)
  } finally {
    page.close()
  }
})

test('opens the window minimised to the taskbar', async () => {
  const page = await serve('<p>ready</p>')
  try {
    const state = await readPage(page.url, { ready: 'document.body.innerText === "ready"', extract: 'document.visibilityState', timeout: 10000 })
    assert.strictEqual(state, 'hidden')
  } finally {
    page.close()
  }
})

test('never reads the same address twice, so that no cached copy is served', async () => {
  const asked = []
  const download = async url => {
    asked.push(url)
    return { ok: false, status: 404 }
  }
  const link = 'https://poe.ninja/poe2/profile/Account-1234/myleague/character/MyCharacter'
  for (let i = 0; i < 2; i++) await assert.rejects(readCharacter(link, { download }), /404/)
  assert.notStrictEqual(asked[0], asked[1])
  for (const url of asked) assert.ok(url.startsWith(`${codeUrl(link)}?`))
})
