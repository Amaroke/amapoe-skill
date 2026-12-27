const test = require('node:test')
const assert = require('node:assert')
const { merge } = require('./settings.js')

test('local settings win over the public ones, key by key', () => {
  assert.deepStrictEqual(merge({ a: { x: 1, y: [1, 2] }, b: 1 }, { a: { y: [3], z: 4 } }), { a: { x: 1, y: [3], z: 4 }, b: 1 })
})
