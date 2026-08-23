const test = require('node:test')
const assert = require('node:assert/strict')

const { installSilentlyAndRestart } = require('../electron/core/update-install.cjs')

test('installs a downloaded update silently and relaunches Plumbago', () => {
  const calls = []
  installSilentlyAndRestart({ quitAndInstall: (...args) => calls.push(args) })
  assert.deepEqual(calls, [[true, true]])
})

test('fails clearly when the packaged updater is unavailable', () => {
  assert.throws(() => installSilentlyAndRestart(null), /installer is unavailable/i)
})
