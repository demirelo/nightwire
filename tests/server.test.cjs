// Check the server rules that need a long wait or a hostile request.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { advance, env } = require('./in-process.cjs')
const NOTE = 'JYKM-76'

const json = { 'Content-Type': 'application/json' }
const send = (route, body, headers = json) =>
  fetch('http://local/api/' + route, { method: 'POST', headers, body, duplex: 'half' })
async function live(token, op, data = {}, status = 200) {
  const res = await send('live', JSON.stringify({ token, op, ...data }))
  const body = await res.json()
  assert.equal(res.status, status, JSON.stringify(body))
  assert.equal(res.headers.get('Cache-Control'), 'no-store')
  return body
}
const count = async (table) => (await env.DB.prepare('SELECT count(*) AS n FROM ' + table).first()).n

test('a waiting room lives while its host polls and closes when the host stops', async () => {
  const [host, guest] = [randomUUID(), randomUUID()]
  const { room } = await live(host, 'create')
  for (let i = 0; i < 10; i++) {
    advance(10_000)
    assert.equal((await live(host, 'poll')).status, 'waiting')
  }
  advance(15_001)
  assert.equal((await live(host, 'poll')).status, 'gone')
  await live(guest, 'join', { room }, 409)
})

test('strangers pair up two by two, never with themselves', async () => {
  const players = Array.from({ length: 10 }, () => randomUUID())
  const first = await Promise.all(players.map((p) => live(p, 'find')))
  assert.equal(new Set(first.map((r) => r.room)).size, 5)
  const now = await Promise.all(players.map((p) => live(p, 'poll')))
  assert(now.every((r) => r.status === 'paired'))
  for (const room of new Set(now.map((r) => r.room)))
    assert.equal(now.filter((r) => r.room === room).length, 2)
})

test('an invitation does not leak into random matching', async () => {
  const [host, stranger] = [randomUUID(), randomUUID()]
  const invite = await live(host, 'create')
  const other = await live(stranger, 'find')
  assert.equal(other.status, 'waiting')
  assert.notEqual(other.room, invite.room)
  await live(stranger, 'leave')
})

test('expired rooms leave the table', async () => {
  advance(10 * 60_000)
  const token = randomUUID()
  await live(token, 'create')
  assert.equal(await count('live_rooms'), 1)
})

test('malformed and oversized requests are refused', async () => {
  const token = randomUUID()
  for (const body of ['', '{', 'null', '[]', '{}'])
    assert.equal((await send('live', body)).status, 400, body)
  await live('not-a-token', 'poll', {}, 400)
  await live(token, 'drop', {}, 400)
  for (const room of ['', 'ABCDE', 'AAAAAA', 7]) await live(token, 'join', { room }, 400)
  for (const pick of [{ round: 6, choice: 0 }, { round: -1, choice: 0 }, { round: 0, choice: 2 }, { round: 0.5, choice: 0 }])
    await live(token, 'pick', pick, 400)
  // A stream has no Content-Length, so the server must count the bytes.
  const flood = new ReadableStream({
    pull(c) {
      c.enqueue(new Uint8Array(200).fill(32))
    },
  })
  assert.equal((await send('live', flood)).status, 400)
  assert.equal((await send('live', '{}', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await send('live', '{}', { ...json, 'Sec-Fetch-Site': 'cross-site' })).status, 403)
})

test('the board keeps one copy of a tune and lists its branches', async () => {
  const { buildSync } = require('esbuild')
  const mod = { exports: {} }
  const code = buildSync({
    entryPoints: [require('node:path').join(__dirname, '../app/codes.ts')],
    bundle: true,
    write: false,
    format: 'cjs',
  }).outputFiles[0].text
  new Function('module', 'exports', code)(mod, mod.exports)
  const { encode } = mod.exports
  const tune = (n) =>
    encode({ station: 1, notes: Array.from({ length: n }, (_, i) => i % 4), stamps: Array(n - 3).fill(9) })
  const post = async (code) => (await send('relay', JSON.stringify({ code }))).status
  const list = async (query = '') => (await fetch('http://local/api/relay' + query)).json()

  assert.equal(await post(tune(3)), 400, 'A house signal is not a broadcast')
  assert.equal(await post(NOTE.slice(0, -1) + '0'), 400, 'A wrong check symbol')
  for (const n of [4, 5, 5, 8]) assert.equal(await post(tune(n)), 200)
  assert.equal(await count('broadcasts'), 3)
  assert.deepEqual((await list()).items, [tune(5), tune(4)])
  assert.deepEqual((await list('?code=' + tune(4))).items, [tune(8), tune(5)])
  assert.deepEqual((await list('?code=' + tune(8))).items, [])
  assert.equal((await fetch('http://local/api/relay?code=nope')).status, 400)
})

test('the server reports an outage instead of failing', async () => {
  const db = env.DB
  env.DB = undefined
  assert.equal((await send('live', JSON.stringify({ token: randomUUID(), op: 'poll' }))).status, 503)
  assert.equal((await fetch('http://local/api/relay')).status, 503)
  env.DB = db
})
