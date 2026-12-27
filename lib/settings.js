const fs = require('node:fs')
const { inHome } = require('./home.js')

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const merge = (base, local) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(local)])]
  .map(key => [key, isObject(base[key]) && isObject(local[key]) ? merge(base[key], local[key]) : key in local ? local[key] : base[key]]))

const readSettings = (file = inHome('settings.local.json')) => {
  if (!fs.existsSync(file)) throw new Error(`Copy settings.local.example.json to ${file} and fill it in`)
  return merge(require('../settings.json'), JSON.parse(fs.readFileSync(file, 'utf8')))
}

module.exports = { merge, readSettings }
