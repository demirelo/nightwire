// Run every check that needs no server, all at the same time.
const { spawn } = require('node:child_process')
const path = require('node:path')
const local = ['-r', './tests/in-process.cjs']
const checks = [
  ['check-tapes.cjs'],
  [...local, 'check-live.mjs'],
  ['--test', 'tests/server.test.cjs'],
]
const run = (args) =>
  new Promise((done) => {
    const began = Date.now()
    const child = spawn(process.execPath, ['--no-warnings', ...args], { cwd: path.join(__dirname, '..') })
    let output = ''
    child.stdout.on('data', (d) => (output += d))
    child.stderr.on('data', (d) => (output += d))
    child.on('close', (code) => {
      const name = args.filter((a) => /\.[cm]js$/.test(a) && !a.includes('in-process')).join(' ')
      console.log((code ? 'FAIL ' : 'PASS ') + name + ' ' + ((Date.now() - began) / 1000).toFixed(1) + ' s')
      if (code) console.log(output)
      done(code)
    })
  })
Promise.all(checks.map(run)).then((codes) => {
  if (codes.some(Boolean)) process.exitCode = 1
})
