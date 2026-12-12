import { env } from 'cloudflare:workers'
import { decode, formatPayload, payload } from '../../codes'

export const dynamic = 'force-dynamic'

const json = (data: object, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

const invalid = () => json({ error: 'Invalid broadcast code.' }, 400)
const offline = () => json({ error: 'The broadcast board is offline.' }, 503)

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const code = params.get('code')
  const ancestor = code === null ? null : decode(code)
  if (code !== null && !ancestor) return invalid()
  if (ancestor?.notes.length === 8) return json({ items: [] })
  const db = env.DB
  if (!db) return offline()
  try {
    let query
    if (ancestor) {
      // All symbols sort before '~'. Strict bounds exclude the ancestor.
      const start = payload(ancestor)
      query = db
        .prepare(
          `SELECT payload FROM broadcasts WHERE payload > ? AND payload < ?
         ORDER BY (depth = 8) DESC, id DESC LIMIT 28`,
        )
        .bind(start, start + '~')
    } else {
      query = db.prepare('SELECT payload FROM broadcasts WHERE depth < 8 ORDER BY id DESC LIMIT 28')
    }
    const { results } = await query.all<{ payload: string }>()
    const items = results.map(({ payload }) => formatPayload(payload)).filter((code) => decode(code))
    return json({ items })
  } catch {
    return offline()
  }
}

// The only accepted content is a small JSON envelope with one signal.
async function readCode(request: Request): Promise<string | null> {
  const stream = request.body?.getReader()
  if (!stream || Number(request.headers.get('content-length')) > 256) return null
  const bytes = new Uint8Array(256)
  let length = 0
  try {
    for (;;) {
      const { done, value } = await stream.read()
      if (done) break
      if (length + value.length > bytes.length) {
        await stream.cancel()
        return null
      }
      bytes.set(value, length)
      length += value.length
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)))
    return typeof parsed?.code === 'string' && Object.keys(parsed).length === 1 ? parsed.code : null
  } catch {
    return null
  } finally {
    stream.releaseLock()
  }
}

export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') {
    return json({ error: 'Open the game to broadcast.' }, 403)
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Use a JSON request.' }, 415)
  }
  const signal = decode((await readCode(request)) ?? '')
  if (!signal || signal.notes.length < 4) return invalid()
  const db = env.DB
  if (!db) return offline()
  const body = payload(signal)
  const now = Date.now()
  try {
    // One transaction limits total board growth without storing an address,
    // account or device ID. Retries never bump an existing tune to the top.
    const [, , found] = await db.batch([
      db
        .prepare(
          `INSERT OR IGNORE INTO broadcasts (payload, depth, received)
         SELECT ?, ?, ? WHERE
         (SELECT count(*) FROM broadcasts WHERE received > ?) < 300`,
        )
        .bind(body, signal.notes.length, now, now - 60_000),
      db.prepare('DELETE FROM broadcasts WHERE id <= (SELECT max(id) - 8192 FROM broadcasts)'),
      db.prepare('SELECT 1 FROM broadcasts WHERE payload = ?').bind(body),
    ])
    if (!found.results.length) return json({ error: 'The board is busy. Try again in a minute.' }, 429)
    return json({ ok: true })
  } catch {
    return offline()
  }
}
