const fs = require('node:fs')
const path = require('node:path')

const LOCAL = path.join(__dirname, '..', 'settings.local.json')

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const merge = (base, local) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(local)])]
  .map(key => [key, isObject(base[key]) && isObject(local[key]) ? merge(base[key], local[key]) : key in local ? local[key] : base[key]]))

const readSettings = () => {
  if (!fs.existsSync(LOCAL)) throw new Error('Copy settings.local.example.json to settings.local.json and fill it in')
  return merge(require('../settings.json'), JSON.parse(fs.readFileSync(LOCAL, 'utf8')))
}

module.exports = { merge, readSettings }
