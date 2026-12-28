const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const zlib = require('node:zlib')
const { spawn } = require('node:child_process')
const { extract } = require('./extract.js')

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const fileName = url => decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/[<>:"/\\|?*]/g, '_')

const findBrowser = () => {
  const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
  const found = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap(file => roots.map(root => path.join(root, file)))
    .find(file => fs.existsSync(file))
  if (!found) throw new Error('Neither Chrome nor Edge found on this PC')
  return found
}

const connect = async url => {
  const socket = new WebSocket(url)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = () => reject(new Error('Cannot connect to the browser'))
  })
  const waiting = new Map()
  let last = 0
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data)
    if (!waiting.has(id)) return
    const { resolve, reject } = waiting.get(id)
    waiting.delete(id)
    error ? reject(new Error(error.message)) : resolve(result)
  }
  socket.onclose = () => {
    for (const { reject } of waiting.values()) reject(new Error('Browser closed while reading'))
    waiting.clear()
  }
  return (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (socket.readyState !== WebSocket.OPEN) return reject(new Error('Browser closed while reading'))
    waiting.set(++last, { resolve, reject })
    socket.send(JSON.stringify({ id: last, method, params, sessionId }))
  })
}

const readPage = async (url, { ready, extract, headless = false, timeout = 90000 }) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-'))
  const browser = spawn(findBrowser(), [
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    headless ? '--headless=new' : '--no-startup-window'
  ], { stdio: 'ignore' })
  const exited = new Promise(resolve => {
    browser.once('exit', resolve)
    browser.once('error', resolve)
  })
  let send
  try {
    const portFile = path.join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100)
    if (!fs.existsSync(portFile)) throw new Error('The browser does not start')
    const [port, route] = fs.readFileSync(portFile, 'utf8').trim().split('\n')
    send = await connect(`ws://127.0.0.1:${port}${route}`)

    const { targetId } = await send('Target.createTarget', headless ? { url } : { url, newWindow: true, windowState: 'minimized' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const evaluate = async expression => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, replMode: true, awaitPromise: true, returnByValue: true }, sessionId)
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }

    const limit = Date.now() + timeout
    while (!await evaluate(ready).catch(() => false)) {
      if (Date.now() > limit) throw new Error(`Data not found, the page shows: ${await evaluate("document.title + ' | ' + document.body.innerText.slice(0, 300)")}`)
      await sleep(500)
    }
    return await evaluate(extract)
  } finally {
    if (send) await send('Browser.close').catch(() => {})
    await Promise.race([exited, sleep(5000).then(() => browser.kill())])
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
    } catch {}
  }
}

const codeUrl = link => {
  const { hostname, pathname } = new URL(link)
  const profile = pathname.match(/\/poe2\/profile\/([^/]+)\/([^/]+)\/character\/([^/]+)/)
  const builds = pathname.match(/\/poe2\/builds\/([^/]+)\/character\/([^/]+)\/([^/]+)/)
  if (hostname !== 'poe.ninja' || !(profile || builds)) throw new Error(`Expected a PoE2 character link on poe.ninja, got: ${link}`)
  const [account, league, name] = profile ? profile.slice(1) : [builds[2], builds[1], builds[3]]
  return `https://poe.ninja/poe2/pob/raw/profile/code/${account}/${league}/${name}`
}

const downloadCode = url => fetch(url, { signal: AbortSignal.timeout(30000) })

const readCharacter = async (link, { download = downloadCode } = {}) => {
  const response = await download(`${codeUrl(link)}?fresh=${randomUUID()}`)
  if (!response.ok) throw new Error(`Character not found on poe.ninja, status ${response.status}`)
  const code = await response.text()
  let xml
  try {
    xml = zlib.inflateSync(Buffer.from(code.trim(), 'base64url')).toString('utf8')
  } catch {
    throw new Error('Unreadable poe.ninja export')
  }
  return extract(xml)
}

module.exports = { codeUrl, readPage, readCharacter }

if (require.main === module) {
  const [folder, ...urls] = process.argv.slice(2)
  const read = async () => {
    if (!urls.length) throw new Error('Usage: node lib/poe-ninja.js <folder> <poe.ninja link> [more links]')
    const results = await Promise.all(urls.map(url => readCharacter(url)))
    fs.mkdirSync(folder, { recursive: true })
    results.forEach(({ xml, ...character }, i) => {
      const file = path.join(folder, fileName(urls[i]))
      fs.writeFileSync(`${file}.xml`, xml)
      fs.writeFileSync(`${file}.json`, `${JSON.stringify(character, null, 1)}\n`)
      console.log(`${file}.json and .xml: level ${character.build.level}, DPS ${Math.round(character.stats.TotalDPS)}, EHP ${Math.round(character.stats.TotalEHP)}`)
    })
  }
  read().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
