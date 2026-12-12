export type Signal = {
  station: number
  notes: number[]
  stamps: number[]
}

export const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const pair = (x: number) => alphabet[x >>> 5] + alphabet[x & 31]

function checksum(body: string) {
  // A ten-bit cyclic check catches all single-symbol substitutions and
  // adjacent transpositions. This is a transcription aid, not a signature.
  let state = 0x365
  for (const symbol of body) {
    state ^= alphabet.indexOf(symbol) << 5
    for (let bit = 0; bit < 5; bit++) {
      state = ((state << 1) ^ (state & 0x200 ? 0x233 : 0)) & 0x3ff
    }
  }
  return pair(state)
}

function inRange(n: number, max: number) {
  return Number.isInteger(n) && n >= 0 && n <= max
}

// Each added note occupies a whole pair of symbols, so an ancestor's
// payload is the exact prefix of every branch, even across offline turns.
export function payload({ station, notes, stamps }: Signal): string {
  if (
    !inRange(station, 2) ||
    !Array.isArray(notes) ||
    !Array.isArray(stamps) ||
    notes.length < 3 ||
    notes.length > 8 ||
    stamps.length !== notes.length - 3 ||
    !Array.from(notes).every((n) => inRange(n, 3)) ||
    !Array.from(stamps).every((n) => inRange(n, 255))
  ) {
    throw new RangeError('Invalid signal')
  }
  let body = pair(0x200 | (station << 6) | (notes[0] << 4) | (notes[1] << 2) | notes[2])
  for (let i = 0; i < stamps.length; i++) {
    body += pair((stamps[i] << 2) | notes[i + 3])
  }
  return body
}

export function formatPayload(body: string): string {
  return (body + checksum(body)).replace(/(.{4})(?=.)/g, '$1-')
}

export function encode(s: Signal): string {
  return formatPayload(payload(s))
}

export function decode(text: string): Signal | null {
  if (typeof text !== 'string' || text.length > 40 || /[^0-9a-zA-Z\s-]/.test(text)) return null
  const raw = text.replace(/[\s-]/g, '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')
  if (raw.length < 4 || raw.length > 14 || raw.length % 2 !== 0 || raw.includes('U')) return null
  const body = raw.slice(0, -2)
  if (raw.slice(-2) !== checksum(body)) return null
  const read = (i: number) => (alphabet.indexOf(body[i]) << 5) | alphabet.indexOf(body[i + 1])
  const first = read(0)
  if (first >>> 8 !== 2 || ((first >>> 6) & 3) === 3) return null
  const station = (first >>> 6) & 3
  const notes = [(first >>> 4) & 3, (first >>> 2) & 3, first & 3]
  const stamps: number[] = []
  for (let i = 2; i < body.length; i += 2) {
    const turn = read(i)
    stamps.push(turn >>> 2)
    notes.push(turn & 3)
  }
  return { station, notes, stamps }
}
