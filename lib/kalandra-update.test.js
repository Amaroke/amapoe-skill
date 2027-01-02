const test = require('node:test')
const assert = require('node:assert')
const { createHash } = require('node:crypto')
const { compareVersions, pickRelease, plan, install } = require('./kalandra-update.js')

const content = Buffer.from('installer')
const sha256 = createHash('sha256').update(content).digest('hex')
const release = (version, { prerelease = false, draft = false, digest = `sha256:${sha256}`, assets } = {}) => ({
  tag_name: `v${version}`,
  prerelease,
  draft,
  html_url: `https://github.com/davidcristian/Kalandra/releases/tag/v${version}`,
  assets: assets ?? [
    { name: `Kalandra-${version}.exe`, size: 1, digest, browser_download_url: 'https://github.com/portable' },
    { name: `Kalandra-Setup-${version}.exe`, size: 129e6, digest, browser_download_url: `https://github.com/setup-${version}` }
  ]
})
const releases = [release('1.2.3', { prerelease: true }), release('1.2.0'), release('1.10.0', { draft: true }), release('1.1.1')]

const fakeApp = ({ version = '1.2.0', after = '1.2.3', open = true, file = content } = {}) => {
  const calls = []
  let installed = version
  return {
    calls,
    installed: () => installed,
    running: () => open,
    download: async url => { calls.push(`download ${url}`); return file },
    close: async () => { calls.push('close') },
    backup: () => { calls.push('backup'); return 'config-backup.json' },
    run: async (name, data) => { calls.push(`run ${name} ${data}`); installed = after },
    start: () => { calls.push('start') }
  }
}

test('compares versions by number', () => {
  assert.ok(compareVersions('1.10.0', '1.9.9') > 0)
  assert.ok(compareVersions('1.2.0', '1.2.3') < 0)
  assert.strictEqual(compareVersions('1.2.0', '1.2.0'), 0)
})

test('picks the newest stable version, or the newest pre-release when asked', () => {
  assert.strictEqual(pickRelease(releases, 'stable').version, '1.2.0')
  assert.strictEqual(pickRelease(releases, 'prerelease').version, '1.2.3')
  assert.strictEqual(pickRelease([release('1.3.0'), ...releases], 'prerelease').version, '1.3.0')
})

test('takes the installer and never the portable copy', () => {
  const { url, name, sha256: expected } = pickRelease(releases, 'stable')
  assert.deepStrictEqual([url, name, expected], ['https://github.com/setup-1.2.0', 'Kalandra-Setup-1.2.0.exe', sha256])
})

test('refuses an unknown channel and a release without installer or digest', () => {
  assert.throws(() => pickRelease(releases, 'beta'), /kalandraChannel/)
  assert.throws(() => pickRelease([release('1.2.0', { assets: [] })], 'stable'), /No installer/)
  assert.throws(() => pickRelease([release('1.2.0', { digest: null })], 'stable'), /No SHA-256/)
})

test('plans an update only for a newer version', () => {
  assert.deepStrictEqual(plan('1.2.0', pickRelease(releases, 'stable')).status, 'UP TO DATE')
  assert.deepStrictEqual(plan('1.2.3', pickRelease(releases, 'stable')).status, 'UP TO DATE')
  const update = plan('1.2.0', pickRelease(releases, 'prerelease'))
  assert.strictEqual(update.status, 'TO UPDATE')
  assert.match(update.lines.join('\n'), /1\.2\.0 to 1\.2\.3, pre-release/)
})

test('verifies the file before it closes Kalandra, then installs and restarts', async () => {
  const app = fakeApp()
  await install('1.2.3', pickRelease(releases, 'prerelease'), app)
  assert.deepStrictEqual(app.calls, ['download https://github.com/setup-1.2.3', 'close', 'backup', 'run Kalandra-Setup-1.2.3.exe installer', 'start'])
})

test('leaves Kalandra closed when it was closed', async () => {
  const app = fakeApp({ open: false })
  await install('1.2.3', pickRelease(releases, 'prerelease'), app)
  assert.ok(!app.calls.includes('start'))
})

test('runs nothing when the file is not the published one', async () => {
  const app = fakeApp({ file: Buffer.from('other') })
  await assert.rejects(install('1.2.3', pickRelease(releases, 'prerelease'), app), /SHA-256/)
  assert.deepStrictEqual(app.calls, ['download https://github.com/setup-1.2.3'])
})

test('installs only the approved version, and nothing when it is there', async () => {
  const app = fakeApp()
  await assert.rejects(install('1.2.2', pickRelease(releases, 'prerelease'), app), /not the one that was approved/)
  await assert.rejects(install('1.2.0', pickRelease(releases, 'stable'), app), /already/)
  assert.deepStrictEqual(app.calls, [])
})

test('restarts Kalandra and reports an installer that changed nothing', async () => {
  const app = fakeApp({ after: '1.2.0' })
  await assert.rejects(install('1.2.3', pickRelease(releases, 'prerelease'), app), /still 1\.2\.0/)
  assert.strictEqual(app.calls.at(-1), 'start')
})
