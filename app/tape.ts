// Short invitation containing one episode and six choices including skips.
const letters = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const digit = (n: number) => letters[n & 31]
export function tapeCode(seed: number, choices: number[]) {
  let v = seed
  for (const value of choices) v = v * 3 + value + 1
  return 'FM-' + digit(v >> 10) + digit(v >> 5) + digit(v) + digit(v * 17 + (v >> 5) * 7 + (v >> 10) * 13 + 3)
}
export function unpackTape(raw: string, count: number) {
  const code = raw.trim().toUpperCase().split('#').pop()!.replace(/\s|-/g, '')
  if (!/^FM.{4}$/.test(code)) return null
  let v = 0
  for (const char of code.slice(2, 5)) {
    const i = letters.indexOf(char)
    if (i < 0) return null
    v = v * 32 + i
  }
  const choices = []
  for (let i = 0; i < 6; i++) {
    choices.unshift((v % 3) - 1)
    v = Math.floor(v / 3)
  }
  if (v >= count || choices.every((x) => x === -1) || tapeCode(v, choices).replace('-', '') !== code)
    return null
  return { seed: v, choices }
}
