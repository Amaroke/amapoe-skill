const os = require('node:os')
const path = require('node:path')

const homeFolder = env => env.AMAPOE_HOME ? path.resolve(env.AMAPOE_HOME) : path.join(os.homedir(), 'amapoe')
const inHome = name => path.join(homeFolder(process.env), name)

module.exports = { homeFolder, inHome }
