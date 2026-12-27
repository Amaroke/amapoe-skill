const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')
const { ready } = require('./data.js')

const REPO = 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git'
const CACHE = path.join(process.env.LOCALAPPDATA ?? os.tmpdir(), 'poe-build')

const install = async () => {
  const { pob, tree } = await ready()
  const target = path.join(CACHE, `pob-${pob}`)
  if (fs.existsSync(target)) return target
  fs.mkdirSync(CACHE, { recursive: true })
  const partial = fs.mkdtempSync(path.join(CACHE, 'partial-'))
  const git = (...args) => execFileSync('git', args, { stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    git('-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth', '1', '--branch', pob, '--filter=blob:none', '--sparse', REPO, partial)
    git('-C', partial, 'sparse-checkout', 'set', '--no-cone', '/src/*.lua', '/src/Classes/', '/src/Modules/', '/src/Data/', `/src/TreeData/${tree}/*.lua`, `/src/TreeData/${tree}/*.json`, '/src/TreeData/legion/*.lua', '/runtime/lua/', '/runtime/lua51.dll', '/runtime/lua-utf8.dll', '/runtime/vcruntime140.dll', '/manifest.xml')
    fs.renameSync(partial, target)
  } catch (error) {
    fs.rmSync(partial, { recursive: true, force: true })
    if (fs.existsSync(target)) return target
    throw error
  }
  for (const old of fs.readdirSync(CACHE)) if (/^pob-v[\d.]+$/.test(old) && old !== `pob-${pob}`) fs.rmSync(path.join(CACHE, old), { recursive: true, force: true })
  return target
}

const runLua = async (script, request, { timeout = 300000 } = {}) => {
  const root = await install()
  return run(root, script, request, timeout)
}

const run = (root, script, request, timeout) => new Promise((resolve, reject) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'poe-pob-'))
  const [input, output] = ['request.json', 'result.json'].map(name => path.join(folder, name))
  fs.writeFileSync(input, JSON.stringify(request))
  const child = spawn(process.execPath, ['--experimental-ffi', '--no-warnings', __filename, root, script, input, output], { timeout, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { log += data })
  child.once('error', reject)
  child.once('close', () => {
    const result = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output, 'utf8')) : null
    fs.rmSync(folder, { recursive: true, force: true })
    if (!result) return reject(new Error(`Path of Building stopped: ${log.split('\n').filter(line => !/^(Image|missing node)/.test(line)).join('\n').slice(-1500)}`))
    if (result.error) return reject(new Error(result.error))
    resolve(result)
  })
})

const host = (root, script, input, output) => {
  const ffi = require('node:ffi')
  const signature = (result, ...args) => ({ return: result, arguments: args })
  const { functions: lua } = ffi.dlopen(path.join(root, 'runtime', 'lua51.dll'), {
    luaL_newstate: signature('pointer'),
    luaL_openlibs: signature('void', 'pointer'),
    luaL_loadstring: signature('int32', 'pointer', 'string'),
    lua_pcall: signature('int32', 'pointer', 'int32', 'int32', 'int32'),
    lua_tolstring: signature('pointer', 'pointer', 'int32', 'pointer')
  })
  process.chdir(path.join(root, 'src'))
  const state = lua.luaL_newstate()
  lua.luaL_openlibs(state)
  const start = `arg = {} REQUEST, RESULT = [[${input}]], [[${output}]] local ok, err = xpcall(function() dofile([[${script}]]) end, debug.traceback) if not ok then print(err) end io.stdout:flush()`
  if (lua.luaL_loadstring(state, start) || lua.lua_pcall(state, 0, 0, 0)) {
    console.error(ffi.toString(lua.lua_tolstring(state, -1, 0n)))
    process.exitCode = 1
  }
}

module.exports = { install, runLua }

if (require.main === module) host(...process.argv.slice(2))
