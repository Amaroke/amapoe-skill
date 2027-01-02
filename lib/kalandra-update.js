const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync, spawn } = require('node:child_process')
const { close, running } = require('./kalandra.js')
const { readSettings } = require('./settings.js')

const RELEASES = 'https://api.github.com/repos/davidcristian/Kalandra/releases?per_page=30'
const EXE = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Kalandra', 'Kalandra.exe')
const CONFIG = path.join(process.env.APPDATA ?? '', 'kalandra', 'apt-data', 'config.json')
const CHANNELS = ['stable', 'prerelease']
const VERSION = /^v(\d+\.\d+\.\d+)$/

const compareVersions = (a, b) => {
  const [left, right] = [a, b].map(version => version.split('.').map(Number))
  return left.map((number, i) => number - right[i]).find(Boolean) ?? 0
}

const pickRelease = (releases, channel) => {
  if (!CHANNELS.includes(channel)) throw new Error(`kalandraChannel must be ${CHANNELS.join(' or ')}, got: ${channel}`)
  const [found] = releases
    .filter(({ draft, prerelease, tag_name }) => !draft && VERSION.test(tag_name) && (channel === 'prerelease' || !prerelease))
    .map(release => ({ ...release, version: release.tag_name.match(VERSION)[1] }))
    .sort((a, b) => compareVersions(b.version, a.version))
  if (!found) throw new Error('No Kalandra release found on GitHub')
  const name = `Kalandra-Setup-${found.version}.exe`
  const asset = found.assets.find(file => file.name === name)
  if (!asset) throw new Error(`No installer in Kalandra ${found.version}`)
  const sha256 = asset.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1]
  if (!sha256) throw new Error(`No SHA-256 for ${name}`)
  return { version: found.version, prerelease: found.prerelease, name, url: asset.browser_download_url, size: asset.size, sha256, notes: found.html_url }
}

const plan = (installed, { version, prerelease, name, size, notes }) => compareVersions(version, installed) <= 0
  ? { status: 'UP TO DATE', lines: [installed] }
  : { status: 'TO UPDATE', lines: [`${installed} to ${version}${prerelease ? ', pre-release' : ''}`, `${name}, ${Math.round(size / 1e6)} MB`, notes] }

const install = async (approved, release, app) => {
  if (approved !== release.version) throw new Error(`Kalandra ${release.version} is not the one that was approved, nothing was installed`)
  const before = app.installed()
  if (plan(before, release).status === 'UP TO DATE') throw new Error(`Kalandra ${before} is already installed`)
  const data = await app.download(release.url)
  if (createHash('sha256').update(data).digest('hex') !== release.sha256) throw new Error(`The SHA-256 of ${release.name} is not the published one, nothing was installed`)
  const open = app.running()
  await app.close()
  try {
    const backup = app.backup()
    await app.run(release.name, data)
    const after = app.installed()
    if (after !== release.version) throw new Error(`The installer ended but Kalandra is still ${after}`)
    return [`${before} to ${after}`, `backup: ${backup}`]
  } finally {
    if (open) app.start()
  }
}

const installedVersion = () => {
  if (!fs.existsSync(EXE)) throw new Error('Kalandra is not installed: install it from https://github.com/davidcristian/Kalandra/releases')
  const version = execFileSync('powershell', ['-NoProfile', '-Command', '(Get-Item -LiteralPath $env:KALANDRA_EXE).VersionInfo.ProductVersion'], { encoding: 'utf8', env: { ...process.env, KALANDRA_EXE: EXE } })
  return version.trim().split('.').slice(0, 3).join('.')
}

const get = async (url, timeout) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) })
  if (!response.ok) throw new Error(`GitHub unreachable: status ${response.status}`)
  return response
}

const realApp = {
  installed: installedVersion,
  running,
  close,
  download: async url => Buffer.from(await (await get(url, 600000)).arrayBuffer()),
  backup: () => {
    const copy = path.join(path.dirname(CONFIG), `config-before-update-${Date.now()}.json`)
    fs.copyFileSync(CONFIG, copy)
    return copy
  },
  run: async (name, data) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'amapoe-kalandra-'))
    try {
      const file = path.join(folder, name)
      fs.writeFileSync(file, data)
      execFileSync(file, ['/S'], { stdio: 'ignore', timeout: 300000 })
    } finally {
      fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
    }
  },
  start: () => spawn(EXE, [], { detached: true, stdio: 'ignore' }).unref()
}

const main = async args => {
  const release = pickRelease(await (await get(RELEASES, 30000)).json(), readSettings().kalandraChannel)
  if (args.includes('--install')) return console.log(['UPDATED', ...await install(args[args.indexOf('--install') + 1], release, realApp)].join('\n'))
  const { status, lines } = plan(installedVersion(), release)
  console.log([`KALANDRA VERSION: ${status}`, ...lines].join('\n'))
}

module.exports = { compareVersions, pickRelease, plan, install }

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
