import { alphabet, formatPayload, pair } from './codes'
import { friendStories } from './friendStories'

export type FriendTape = { story: number; picks: number[]; name: string }
export type FriendPage = 'make' | FriendTape

export function nickname(s: string) {
  return Array.from(
    s
      .normalize('NFC')
      .replace(/[^\p{L}\p{M}\p{N} .’'-]/gu, '')
      .replace(/ +/g, ' ')
      .trim(),
  )
    .slice(0, 18)
    .join('')
    .trim()
}

// One pair of symbols holds the story index and six answers. The second
// pair catches transcription errors. Anyone with the code can play it.
export function friendCode(story: number, picks: number[]) {
  if (
    !Number.isInteger(story) ||
    !friendStories[story] ||
    story >= 16 ||
    picks.length !== 6 ||
    !Array.from(picks).every((v) => v === 0 || v === 1)
  )
    throw new RangeError('Incomplete tape')
  const bits = picks.reduce((n, v) => (n << 1) | v, story)
  return 'NW-' + formatPayload(pair(bits ^ 0x06d))
}

export function friendHash(tape: FriendTape) {
  const name = nickname(tape.name)
  return '#' + friendCode(tape.story, tape.picks) + (name ? '~' + encodeURIComponent(name) : '')
}

export function readFriend(raw: string): FriendTape | null {
  const key = raw.trim().split('#').pop()!
  if (key.length > 512) return null
  const match = /^NW-([A-Z0-9]{4})(?:~([^~]*))?$/i.exec(key)
  if (!match) return null
  const symbols = match[1].toUpperCase().replace(/O/g, '0').replace(/[LI]/g, '1')
  if (symbols.includes('U') || formatPayload(symbols.slice(0, 2)) !== symbols) return null
  const bits = (alphabet.indexOf(symbols[0]) * 32 + alphabet.indexOf(symbols[1])) ^ 0x06d
  const story = bits >> 6
  if (!friendStories[story]) return null
  let name = ''
  try {
    name = nickname(decodeURIComponent(match[2] || ''))
  } catch {
    return null
  }
  return { story, picks: Array.from({ length: 6 }, (_, i) => (bits >> (5 - i)) & 1), name }
}
