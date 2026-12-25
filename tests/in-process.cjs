// Run the server route inside this process, with an in-memory database and a
// clock that jumps over every wait. Load it before a check:
//   node -r ./tests/in-process.cjs check-live.mjs
// Without it, the same check talks to a local server.
const { readFileSync, readdirSync } = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const path = require('node:path')
const { buildSync } = require('esbuild')
const root = path.join(__dirname, '..')

// The part of the D1 interface that the routes use.
function openDatabase() {
  const db = new DatabaseSync(':memory:')
  for (const file of readdirSync(path.join(root, 'drizzle')).sort())
    if (file.endsWith('.sql')) db.exec(readFileSync(path.join(root, 'drizzle', file), 'utf8'))
  const prepare = (sql, values = []) => ({
    bind: (...next) => prepare(sql, next),
    execute: () => ({ success: true, results: db.prepare(sql).all(...values).map((row) => ({ ...row })) }),
    async all() {
      return this.execute()
    },
    async run() {
      return this.execute()
    },
    async first() {
      return this.execute().results[0] ?? null
    },
  })
  return {
    prepare,
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = statements.map((s) => s.execute())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}

function load(route) {
  const file = path.join(root, 'app/api', route, 'route.ts')
  const { outputFiles } = buildSync({
    entryPoints: [file],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    external: ['cloudflare:workers'],
  })
  const mod = { exports: {} }
  const fakeRequire = (id) => (id === 'cloudflare:workers' ? { env } : require(id))
  new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, fakeRequire)
  return mod.exports
}

const env = { DB: openDatabase() }
const routes = new Map()
const realNow = Date.now
let skipped = 0
Date.now = () => realNow() + skipped
const advance = (ms) => (skipped += ms)

const realTimeout = globalThis.setTimeout
globalThis.setTimeout = (run, ms = 0, ...args) => {
  if (ms > 20) advance(ms)
  return realTimeout(run, Math.min(ms, 1), ...args)
}

globalThis.fetch = async (url, init = {}) => {
  const { pathname } = new URL(url)
  const name = /^\/api\/(\w+)$/.exec(pathname)?.[1]
  if (!name) throw new Error('No route for ' + pathname)
  if (!routes.has(name)) routes.set(name, load(name))
  // The signal belongs to the real clock, so leave it out.
  const { method = 'GET', headers, body, duplex } = init
  return routes.get(name)[method](new Request(url, { method, headers, body, duplex }))
}
module.exports = { advance, env }
