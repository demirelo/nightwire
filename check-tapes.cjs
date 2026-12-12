// Run with node check-tapes.cjs after installing dependencies.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

require.extensions['.ts'] = (mod, file) => {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  }).outputText
  mod._compile(code, file)
}

const { friendCode, friendHash, nickname, readFriend } = require('./app/friendCode.ts')
const { friendStories } = require('./app/friendStories.ts')
const { alphabet, encode, decode, formatPayload, pair } = require('./app/codes.ts')
const { tapeCode, unpackTape } = require('./app/tape.ts')
const { episodes } = require('./app/questions.ts')

const base = 'https://nightwire-fm.demirelo.chatgpt.site/'
const codes = new Set()
const names = [
  ['', ''], ['  Astrid  Å  ', 'Astrid Å'], ['I\u0307pek', 'İpek'], ['Ömer', 'Ömer'],
  ["Lee-Anne O'Neil", "Lee-Anne O'Neil"], ['Yue 李', 'Yue 李'], ['آمنة', 'آمنة'],
  ['वेदा', 'वेदा'], ['O’Malley Jr.', 'O’Malley Jr.'], ['🛸', ''], ['  J#o~e%  ', 'Joe'],
  ['1234567890123456789', '123456789012345678'], ['𠮷'.repeat(19), '𠮷'.repeat(18)]
]

assert.equal(friendStories.length, 5)
let mutations = 0
for (const [story, ep] of friendStories.entries()) {
  assert.equal(ep.scenes.length, 6)
  for (let i = 0; i < 64; i++) {
    const picks = i.toString(2).padStart(6, '0').split('').map(Number)
    const tape = { story, picks, name: '' }
    const code = friendCode(story, picks)
    assert.match(code, /^NW-[0-9A-HJKMNP-TV-Z]{4}$/)
    assert(!codes.has(code))
    codes.add(code)
    assert.deepEqual(readFriend(code), tape)
    assert.deepEqual(readFriend('  #' + code.toLowerCase() + '  '), tape)
    assert.deepEqual(readFriend(code.replaceAll('0', 'O').replaceAll('1', 'L')), tape)
    assert.deepEqual(readFriend(code.replaceAll('1', 'I')), tape)
    assert.equal(decode(code), null, 'Legacy signal codec accepted ' + code)
    assert.equal(unpackTape(code, episodes.length), null)
    for (const [name, expected] of names) {
      assert.equal(nickname(name), expected)
      const hash = friendHash({ ...tape, name })
      assert.equal(hash, '#' + code + (expected ? '~' + encodeURIComponent(expected) : ''))
      const url = new URL(hash, base)
      assert.deepEqual(readFriend(url.href), { ...tape, name: expected })
      assert.deepEqual(readFriend(url.hash), { ...tape, name: expected })
    }
    for (let pos = 3; pos < 7; pos++) {
      for (const c of alphabet) {
        if (code[pos] === c) continue
        const altered = code.slice(0, pos) + c + code.slice(pos + 1)
        assert.equal(readFriend(altered), null, code + ' became ' + altered)
        mutations++
      }
      if (pos === 6 || code[pos] === code[pos+1]) continue
      const swapped = code.slice(0, pos) + code[pos+1] + code[pos] + code.slice(pos+2)
      assert.equal(readFriend(swapped), null, code + ' became ' + swapped)
      mutations++
    }
  }
}
assert.equal(codes.size, 320)
console.log('Passed', codes.size, 'unique tapes,', codes.size * names.length, 'name cases,', mutations, 'transcription errors')

// All checksummed two-symbol payloads outside the five stories must fail.
for (let i = 0; i < 1024; i++) {
  const code = 'NW-' + formatPayload(pair(i))
  assert.equal(Boolean(readFriend(code)), codes.has(code))
}
const example = [...codes][0]
const malformed = [
  '', 'NW', 'ROOM-ABCDEF', '#make', example.slice(3), example.slice(0, -1), example + 'X',
  example.replace('NW-', 'NW'), 'NW-U000', 'NW-000U', 'NW- 000', 'NW-💫💫', example + '~a~b',
  example + '~%', example + '~%ZZ', example + '~%C3%28', example + '~' + 'x'.repeat(513)
]
for (const text of malformed) assert.equal(readFriend(text), null, text)
for (const story of [-1, 0.5, 5, 16, NaN, Infinity]) {
  assert.throws(() => friendCode(story, [1, 0, 1, 0, 1, 0]), RangeError)
}
for (const picks of [[], [0,1], [0,1,0,1,0,1,0], [2,1,0,1,0,1], [-1,1,1,1,0,0], [0,0,0,0,0,'1'], Array(6)]) {
  assert.throws(() => friendCode(0, picks), RangeError)
}
console.log('Passed unused payloads, malformed links and invalid writer inputs')

// Historical fixtures from tapeqa.cjs and nwqa.cjs.
assert.deepEqual(unpackTape('FM-2GVJ', episodes.length), { seed: 0, choices: [0,1,1,0,1,0] })
assert.equal(encode(decode('JYKM-76')), 'JYKM-76')
assert.equal(readFriend('JYKM-76'), null)
let oldTapes = 0
for (let seed = 0; seed < episodes.length; seed++) {
  for (let mask = 1; mask < 3 ** 6; mask++) {
    const choices = mask.toString(3).padStart(6, '0').split('').map(x => Number(x) - 1)
    const code = tapeCode(seed, choices)
    assert.deepEqual(unpackTape(base + '#' + code, episodes.length), {seed, choices})
    assert.equal(readFriend(base + '#' + code), null)
    oldTapes++
  }
}
let oldSignals = 0
for (let station = 0; station < 3; station++) {
  for (let i = 0; i < 64; i++) {
    const notes = i.toString(4).padStart(3, '0').split('').map(Number)
    const stamps = []
    for (let n = 3; n <= 8; n++) {
      const signal = {station, notes, stamps}
      const code = encode(signal)
      assert.deepEqual(decode(code), signal)
      assert.equal(readFriend(code), null)
      assert.equal(readFriend(base + '#' + code), null)
      oldSignals++
      notes.push(n % 4)
      stamps.push(n % 2 ? 255 : 0)
    }
  }
}
console.log('Passed', oldTapes, 'legacy tapes and', oldSignals, 'legacy signals')
