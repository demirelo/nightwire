import { env } from 'cloudflare:workers'
import { LIVE_RULES, type LiveRequest, type LiveState } from '../../liveTypes'
import type { liveRooms } from '../../../db/schema'

export const dynamic = 'force-dynamic'

type Room = typeof liveRooms.$inferSelect
const { rounds, countdownMs, roundMs, chooseMs, rematchMs } = LIVE_RULES
const duration = rounds * roundMs
const waiting = 15_000
const keepResults = 5 * 60_000
const symbols = '23456789BCDFGHJKMNPQRSTVWXYZ'
const ops = new Set(['find', 'create', 'join', 'poll', 'pick', 'leave', 'again'])
const respond = (body: LiveState | { error: string }, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const error = (message: string, status = 400) => respond({ error: message }, status)
const offline = () => error('The station is offline. Try again.', 503)

function code(): string {
  return Array.from(crypto.getRandomValues(new Uint16Array(6)), (n) => symbols[n % symbols.length]).join('')
}

async function participant(value: string) {
  const bytes = new TextEncoder().encode(value.toLowerCase())
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}

async function read(request: Request): Promise<LiveRequest | null> {
  if (!request.body || Number(request.headers.get('content-length')) > 512) return null
  const reader = request.body.getReader()
  try {
    const bytes = new Uint8Array(512)
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (size + value.length > bytes.length) {
        await reader.cancel()
        return null
      }
      bytes.set(value, size)
      size += value.length
    }
    const data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)))
    if (
      !ops.has(data?.op) ||
      typeof data.token !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.token)
    )
      return null
    if (data.op === 'join') {
      if (typeof data.room !== 'string') return null
      data.room = data.room.toUpperCase().replace(/[\s-]/g, '')
      if (data.room.length !== 6 || ![...data.room].every((c) => symbols.includes(c))) return null
    }
    if (
      data.op === 'pick' &&
      (!Number.isInteger(data.round) ||
        data.round < 0 ||
        data.round >= rounds ||
        (data.choice !== 0 && data.choice !== 1))
    )
      return null
    return data
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

// Each round uses two bits. 00 is empty, 01 is choice 0 and 10 is choice 1.
const pickAt = (bits: number, i: number) => ((bits >>> (i * 2)) & 3) - 1
function state(row: Room | undefined, user: string, now: number): LiveState {
  const host = row?.host === user
  const missing = () => Array<number>(rounds).fill(-1)
  if (!row || row.expires <= now || (host ? row.hostLeft : row.guestLeft)) {
    return {
      now,
      room: row?.room ?? '',
      mode: row?.mode ?? 'random',
      status: 'gone',
      start: 0,
      seed: 0,
      me: missing(),
      them: missing(),
      theirPick: false,
      again: false,
      otherAgain: false,
      otherLeft: false,
    }
  }
  const mine = host ? row.hostPicks : row.guestPicks
  const theirs = host ? row.guestPicks : row.hostPicks
  const elapsed = now - row.start
  const current = Math.floor(elapsed / roundMs)
  return {
    now,
    room: row.room,
    mode: row.mode,
    status: row.guest ? 'paired' : 'waiting',
    start: row.start,
    seed: row.seed,
    me: missing().map((_, i) => pickAt(mine, i)),
    them: missing().map((_, i) => (elapsed >= i * roundMs + chooseMs ? pickAt(theirs, i) : -1)),
    theirPick: current >= 0 && current < rounds && pickAt(theirs, current) !== -1,
    again: !!(host ? row.hostAgain : row.guestAgain),
    otherAgain: !!(host ? row.guestAgain : row.hostAgain),
    otherLeft: !!(host ? row.guestLeft : row.hostLeft),
  }
}

const membership = '(host = ? OR guest = ?)'
const unclaimed = 'NOT EXISTS (SELECT 1 FROM live_rooms WHERE ' + membership + ')'
const selectRoom = `SELECT room, mode, host, guest, created, expires, start, seed,
  host_picks AS hostPicks, guest_picks AS guestPicks,
  host_again AS hostAgain, guest_again AS guestAgain,
  host_left AS hostLeft, guest_left AS guestLeft FROM live_rooms WHERE ${membership}`

export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') return error('Open the game first.', 403)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return error('Use a JSON request.', 415)
  }
  const body = await read(request)
  if (!body) return error('Check your code and try again.')
  const db = env.DB
  if (!db) return offline()
  const { op, room } = body
  const user = await participant(body.token)
  const now = Date.now()
  const start = now + countdownMs
  const expiry = start + duration + keepResults
  const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff
  const statements: D1PreparedStatement[] = []
  const sql = (text: string, ...values: (string | number)[]) =>
    statements.push(db.prepare(text).bind(...values))

  try {
    if (op === 'find' || op === 'create' || op === 'join') {
      // Remove a bounded batch of expired rows. Keep a short tombstone so
      // a delayed retry cannot reopen a cancelled room.
      sql(
        'DELETE FROM live_rooms WHERE room IN (SELECT room FROM live_rooms WHERE expires <= ? ORDER BY expires LIMIT 64)',
        now - 60_000,
      )
      if (op !== 'create') {
        // Claim exactly one available host, in the same D1 transaction as
        // any fallback insert. Concurrent find requests cannot miss each other.
        const target = op === 'join' ? "mode = 'invite' AND room = ?" : "mode = 'random'"
        sql(
          `UPDATE live_rooms SET guest = ?, start = ?, expires = ?
             WHERE room = (SELECT room FROM live_rooms
               WHERE guest IS NULL AND host_left = 0 AND expires > ? AND ${target}
               ORDER BY created, rowid LIMIT 1)
               AND ${unclaimed}`,
          user,
          start,
          expiry,
          now,
          ...(op === 'join' ? [room!] : []),
          user,
          user,
        )
      }
      if (op !== 'join') {
        // The second candidate is a fallback for a room-code collision.
        for (let i = 0; i < 2; i++) {
          sql(
            `INSERT OR IGNORE INTO live_rooms (room, mode, host, created, expires, seed)
               SELECT ?, ?, ?, ?, ?, ? WHERE ${unclaimed}
               AND (SELECT count(*) FROM live_rooms WHERE created > ?) < 900`,
            code(),
            op === 'find' ? 'random' : 'invite',
            user,
            now,
            now + waiting,
            seed(),
            user,
            user,
            now - 60_000,
          )
        }
      }
    } else if (op === 'poll') {
      // Renew only an active waiting room. Polling cannot revive a stale host.
      sql(
        `UPDATE live_rooms SET expires = ? WHERE host = ? AND guest IS NULL
           AND host_left = 0 AND expires > ? AND expires <= ?`,
        now + waiting,
        user,
        now,
        now + waiting - 2_000,
      )
    } else if (op === 'pick') {
      const shift = 2 * body.round!
      const bits = (1 + body.choice!) << shift
      const mask = 3 << shift
      const relative = now - body.round! * roundMs
      sql(
        `UPDATE live_rooms SET
             host_picks = CASE WHEN host = ? AND (host_picks & ?) = 0 THEN host_picks | ? ELSE host_picks END,
             guest_picks = CASE WHEN guest = ? AND (guest_picks & ?) = 0 THEN guest_picks | ? ELSE guest_picks END
           WHERE ${membership} AND guest IS NOT NULL AND host_left = 0 AND guest_left = 0
             AND start <= ? AND start > ?`,
        user,
        mask,
        bits,
        user,
        mask,
        bits,
        user,
        user,
        relative,
        relative - chooseMs,
      )
    } else if (op === 'leave') {
      sql(
        `UPDATE live_rooms SET
             host_left = CASE WHEN host = ? THEN 1 ELSE host_left END,
             guest_left = CASE WHEN guest = ? THEN 1 ELSE guest_left END,
             expires = CASE WHEN guest IS NULL THEN ? ELSE expires END
           WHERE ${membership}`,
        user,
        user,
        now,
        user,
        user,
      )
    } else if (op === 'again') {
      sql(
        `UPDATE live_rooms SET
             host_again = CASE WHEN host = ? THEN 1 ELSE host_again END,
             guest_again = CASE WHEN guest = ? THEN 1 ELSE guest_again END
           WHERE ${membership} AND guest IS NOT NULL AND host_left = 0 AND guest_left = 0
             AND start <= ? AND start > ?`,
        user,
        user,
        user,
        user,
        now - duration,
        now - duration - rematchMs,
      )
      // Only the second vote starts a fresh game. Both players see exactly
      // the same start and prompt seed, including after request retries.
      // An odd offset means the eight-episode rotation cannot repeat the
      // last episode, even if the 31-bit seed wraps around.
      sql(
        `UPDATE live_rooms SET start = ?, expires = ?, seed = (seed + ?) % 2147483648,
             host_again = 0, guest_again = 0, host_picks = 0, guest_picks = 0
           WHERE ${membership} AND host_again = 1 AND guest_again = 1
             AND host_left = 0 AND guest_left = 0 AND start <= ? AND start > ?`,
        start,
        expiry,
        seed() | 1,
        user,
        user,
        now - duration,
        now - duration - rematchMs,
      )
    }
    sql(selectRoom, user, user)
    const replies = await db.batch<Room>(statements)
    const row = replies[replies.length - 1].results[0]
    if (op === 'join' && (!row || row.mode !== 'invite' || row.room !== room || row.host === user)) {
      return error('That room is full or has expired. Ask for a new code.', 409)
    }
    if (!row && (op === 'create' || op === 'find'))
      return error('The station is busy. Try again shortly.', 429)
    const result = state(row, user, now)
    if (op === 'pick' && result.status !== 'gone') {
      const since = now - result.start - body.round! * roundMs
      if (result.otherLeft) return error('The other player left.', 409)
      if (result.status !== 'paired' || since < 0 || since >= chooseMs)
        return error('The choice window is closed.', 409)
      if (result.me[body.round!] !== body.choice) return error('You already chose for this round.', 409)
    }
    if (op === 'again' && result.status !== 'gone' && !result.otherLeft) {
      if (result.status !== 'paired' || (now >= result.start && now < result.start + duration))
        return error('The game is still on.', 409)
      if (now >= result.start + duration + rematchMs) return error('The rematch window closed.', 409)
    }
    return respond(result)
  } catch {
    return offline()
  }
}
