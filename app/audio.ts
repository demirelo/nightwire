// Nightwire's little sampler. The game and WAV renderer use the same synthesizer.
// No samples, audio requests, timers or device access at module initialization.
type Tone = Float32Array
type Stereo = [Tone, Tone]
type Flash = (pad: number, index: number) => void
type Cue = 'tune' | 'error' | 'win' | 'click'
const hz = 32000
const beat = 0.5
const bar = 4 * beat
const tau = 2 * Math.PI
const pitches = [64, 67, 71, 74] // E4, G4, B4, D5
const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const mono = (seconds: number) => new Float32Array(Math.ceil(seconds * hz))
const pair = (seconds: number): Stereo => [mono(seconds), mono(seconds)]
const clamp = (n: number) => Math.max(-1, Math.min(1, n))
const bank = new Map<string, Tone>()

function random(seed: number) {
  let s = seed
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 2147483648 - 1
  }
}

// Each voice rings for a little longer than one beat. A fast hammer transient
// keeps consecutive strikes of the same pad distinct on a small speaker.
function key(note: number, channel: number): Tone {
  const id = [note, channel].join(':')
  const cached = bank.get(id)
  if (cached) return cached
  const out = mono(1.12)
  const step = (tau * pitch(note)) / hz
  for (let j = 0; j < out.length; ++j) {
    const t = j / hz,
      phase = step * j
    const p = phase + 0.055 * Math.sin(26 * t) + 0.13 * (1 - Math.exp(-60 * t))
    const strike = Math.exp(-13 * t)
    let wave: number
    if (channel === 1) {
      // Glass tine, lightly inharmonic.
      wave =
        0.7 * Math.sin(p + 0.9 * strike * Math.sin(p * 2.01)) +
        0.22 * Math.sin(p * 2.005) +
        0.1 * Math.sin(p * 3.01) * strike
    } else if (channel === 2) {
      // Detuned reeds, rolled-off square partials.
      wave =
        0.4 * Math.sin(p) +
        0.39 * Math.sin(p * 1.003) +
        0.16 * Math.sin(3 * p) +
        0.08 * Math.sin(5 * p) * strike
    } else {
      wave =
        0.77 * Math.sin(p + (0.28 + 0.62 * strike) * Math.sin(p)) +
        0.18 * Math.sin(p * 2.002) +
        0.09 * Math.sin(p * 4.01) * strike
    }
    out[j] = wave * Math.min(1, t * 230) * Math.exp(-4.75 * t) * Math.min(1, (1.12 - t) * 18)
  }
  bank.set(id, out)
  return out
}

function lay(bus: Stereo, sample: Tone, time: number, gain: number, pan = 0, cut = 10) {
  const start = Math.round(time * hz)
  const size = Math.min(sample.length, bus[0].length - start, Math.floor(cut * hz))
  const gl = gain * Math.sqrt(1 - pan),
    gr = gain * Math.sqrt(1 + pan)
  for (let i = 0; i < size; ++i) {
    const v = sample[i] * Math.min(1, (size - i) / 420)
    bus[0][start + i] += gl * v
    bus[1][start + i] += gr * v
  }
}

function space(bus: Stereo, wet: number) {
  // Dotted eighth and quarter-note cross echoes. Dampen each repeat.
  const [l, r] = bus
  let a = 0,
    b = 0
  for (let i = 0; i < l.length; i++) {
    const x = i >= hz * 0.375 ? r[i - hz * 0.375] : 0
    const y = i >= hz * beat ? l[i - hz * beat] : 0
    a += 0.35 * (x - a)
    b += 0.32 * (y - b)
    l[i] += a * wet
    r[i] += b * wet
  }
}

function oneShot(pad: number, station: number) {
  const bus = pair(1.34)
  lay(bus, key(pitches[pad], station), 0, 0.49)
  space(bus, 0.125)
  return bus
}

function soundEffect(which: Cue) {
  const noise = random(71)
  const bus = pair({ win: 1.04, error: 0.48, tune: 0.25, click: 0.07 }[which])
  if (which === 'win') {
    ;[71, 74, 76, 83].forEach((n, i) => lay(bus, key(n, 1), i * 0.074, 0.24, -0.3 + i * 0.2))
    space(bus, 0.15)
  } else {
    let filtered = 0
    for (let i = 0; i < bus[0].length; ++i) {
      const t = i / hz,
        white = noise()
      filtered += 0.15 * (white - filtered)
      const hiss = white - filtered
      let v: number
      if (which === 'tune') {
        const squelch = 0.74 + 0.26 * Math.sin(260 * t)
        v = (0.14 * hiss * squelch + 0.16 * Math.sin(tau * t * (1100 - t * 2600))) * Math.exp(-14 * t)
      } else if (which === 'error') {
        v =
          0.25 * Math.sin(tau * (125 * t + 7 * (1 - Math.exp(-25 * t)))) * Math.exp(-10 * t) +
          0.06 * Math.sin(1220 * t) * Math.exp(-16 * t)
      } else v = (0.18 * hiss + 0.2 * Math.sin(1600 * t)) * Math.exp(-110 * t)
      bus[0][i] = bus[1][i] = v * Math.min(1, i / 40)
    }
  }
  return bus
}

function percussion() {
  const kick = mono(0.42),
    clap = mono(0.3),
    hat = mono(0.22),
    knock = mono(0.09)
  const noise = random(932)
  let lo = 0,
    previous = 0
  for (let i = 0; i < kick.length; i++) {
    const t = i / hz,
      v = noise(),
      air = v - previous
    previous = v
    lo += 0.4 * (v - lo)
    const phase = tau * (51 * t + 2.8 * (1 - Math.exp(-47 * t)))
    kick[i] =
      (Math.sin(phase) + 0.2 * Math.sin(phase * 2) + 0.18 * air * Math.exp(-260 * t)) *
      Math.min(1, t * 560) *
      Math.exp(-11.2 * t)
    if (i < clap.length) {
      const snap = Math.exp(-((t < 0.029 ? t % 0.01 : t - 0.029) * (t < 0.029 ? 160 : 24)))
      clap[i] = (lo * 0.9 + v * 0.12) * snap + 0.24 * Math.sin(t * 1190) * Math.exp(-35 * t)
    }
    if (i < hat.length) hat[i] = air * 0.5 * Math.exp(-23 * t)
    if (i < knock.length)
      knock[i] = (Math.sin(t * 3415) + 0.5 * Math.sin(t * 5320) + 0.25 * v) * Math.exp(-70 * t)
  }
  return { kick, clap, hat, knock }
}

function sub(note: number) {
  const sample = mono(1)
  const step = (tau * pitch(note)) / hz
  for (let i = 0; i < sample.length; ++i) {
    const t = i / hz,
      phase = step * i
    const low = 0.75 * Math.sin(phase) + 0.32 * Math.sin(phase * 2) + 0.18 * Math.sin(phase * 3)
    sample[i] = low * Math.min(1, t * 80) * Math.exp(-1.36 * t)
  }
  return sample
}

// Four two-bar phrases. The first is literal, the second syncopated, the
// third chopped, and the fourth brings back the original eight notes.
const offsets = [
  [0, 1, 2, 3, 4, 5, 6, 7],
  [0, 0.79, 1.5, 3, 4, 4.79, 5.5, 6.79],
  [0, 1, 1.79, 2.5, 4, 4.5, 5.79, 6.5],
  [0, 1, 2, 3, 4, 5, 6, 7],
]
// Side B. A pair of beating reeds with a short, closing filter envelope.
// The same voice makes the clipped chord stabs and the offbeat bass.
function reed(midi: number): Tone {
  const id = 'reed:' + midi
  const saved = bank.get(id)
  if (saved) return saved
  const note = mono(0.44),
    inc = (tau * pitch(midi)) / hz
  let lo = 0,
    hi = 0
  for (let i = 0; i < note.length; i++) {
    const t = i / hz
    const p = i * inc + 0.28 * (1 - Math.exp(-100 * t))
    const raw =
      Math.sin(p) * 0.37 +
      Math.sin(p * 1.008) * 0.32 +
      Math.sin(p * 2) * 0.32 +
      Math.sin(p * 3.008) * 0.21 +
      Math.sin(p * 4.018) * 0.14 +
      Math.sin(p * 5) * 0.12 +
      Math.sin(p * 7.01) * 0.08
    const cutoff = 0.084 + 0.66 * Math.exp(-17 * t)
    lo += cutoff * (raw - lo)
    hi += cutoff * (lo - hi)
    note[i] = Math.tanh(hi * 1.82) * Math.min(1, t * 350) * Math.exp(-3.1 * t)
  }
  bank.set(id, note)
  return note
}

function clubMix(notes: number[], station: number) {
  const drums = pair(8 * bar),
    rave = pair(8 * bar),
    lead = pair(8 * bar)
  const { kick, clap, hat, knock } = percussion()
  const dice = random(1469 + station)
  const chords = [
    [28, 55, 59, 62],
    [28, 55, 59, 64],
    [36, 52, 55, 59],
    [38, 54, 57, 64],
    [33, 55, 59, 60],
    [36, 55, 59, 62],
    [38, 54, 57, 64],
    [28, 55, 59, 64],
  ]
  for (let b = 0; b < 8; b++) {
    const [root, ...chord] = chords[b],
      pulse = b * bar
    const time = (i: number) => pulse + (beat * (i + (i % 2 ? 0.085 : 0))) / 4
    const lift = b === 3,
      last = b === 7,
      drop = b >= 4
    const bass = sub(root)
    for (let n = 0; n < (lift ? 2 : 4); ++n) {
      const at = time(4 * n)
      lay(drums, kick, at, 0.65)
      lay(drums, bass, at + 0.104, 0.29, 0, 0.36)
      lay(drums, reed(root), at + beat / 2, 0.32, 0, 0.216)
      if (n % 2) {
        lay(drums, clap, at + 0.007, 0.32, -0.15)
        lay(drums, clap, at + 0.026, 0.18, 0.65)
      }
      if (drop && !last) lay(drums, reed(root + 12), time(4 * n + 1), 0.12, 0, 0.091)
    }
    for (let i = 0; i < 16; i++) {
      const accent = i % 4 === 2
      if (accent || drop || i % 2 === 0) {
        lay(
          drums,
          hat,
          time(i),
          accent ? 0.147 : 0.047 + dice() * 0.012,
          dice() * 0.72,
          accent ? 0.216 : 0.047,
        )
      }
      if (lift && i >= 8) {
        const f = (i - 8) / 8
        lay(drums, clap, time(i), 0.1 + 0.22 * f, f - 0.5, 0.111)
        if (i >= 12) lay(drums, clap, time(i) + 0.062, 0.12 + 0.053 * f, 0.5 - f, 0.05)
      }
    }
    for (const i of [3, 7, 13]) lay(drums, knock, time(i), 0.083, dice() * 0.7)
    const gates = lift ? [0, 3, 6, 8, 10, 12, 14] : drop ? [0, 3, 6, 9, 11, 14] : [0, 3, 6, 11, 14]
    gates.forEach((n, j) => {
      chord.forEach((note, k) => {
        const pan = (k - 1) * (j % 2 ? 0.68 : -0.68)
        lay(rave, reed(note), time(n) + k * 0.004, drop ? 0.13 : 0.106, pan, n === 0 ? 0.285 : 0.128)
      })
    })
    // Answer the hook on the opposite side of the beat after the break.
    if (drop)
      [2, 5, 7, 10, 13, 15].forEach((n, j) => {
        const top = chord[(j + b) % 3] + (j === 2 || j === 4 ? 24 : 12)
        lay(lead, key(top, 1), time(n), j % 2 ? 0.134 : 0.168, j % 2 ? 0.72 : -0.72, 0.174)
      })
  }
  offsets.forEach((times, section) =>
    times.forEach((t, j) => {
      const note = pitches[notes[j % notes.length]]
      const at = section * 2 * bar + t * beat
      lay(lead, key(note, station), at, 0.416, dice() * 0.14, 0.47)
      lay(rave, reed(note - 12), at + 0.013, 0.157, -0.32, 0.226)
      if (section >= 2) lay(rave, reed(note), at + 0.018, 0.109, 0.49, 0.159)
    }),
  )
  space(lead, 0.25)
  space(rave, 0.136)
  let tail = 0
  for (let i = 0; i < drums[0].length; i++) {
    const t = i / hz
    const pump = Math.min(1, 0.14 + (t % beat) * 4.7)
    const fade = Math.min(1, i / 90, (drums[0].length - i) / (hz * 0.11))
    const hiss = dice()
    const sweep = t < 6 ? 0 : t < 8 ? 0.086 * ((t - 6) / 2) ** 3 : 0.113 * Math.exp((8 - t) * 2.7)
    tail += 0.18 * (hiss - tail)
    for (let c = 0; c < 2; c++) {
      const dry = drums[c][i] + rave[c][i] * pump + lead[c][i] * (0.65 + 0.35 * pump)
      drums[c][i] = 0.955 * fade * Math.tanh((dry + sweep * (hiss - tail)) * 1.28)
    }
  }
  return drums
}

function compileMix(notes: number[], station: number) {
  if (station >= 3 && station <= 5) return clubMix(notes, station % 3)
  const bus = pair(8 * bar)
  const keys = pair(8 * bar)
  const { kick, hat, clap, knock } = percussion()
  const rng = random(245 + station)
  const chords = [
    [28, 55, 59, 62, 66],
    [36, 52, 55, 59, 62],
    [31, 54, 57, 59, 62],
    [38, 52, 55, 57, 60],
    [33, 52, 55, 59, 60],
    [36, 52, 55, 59, 62],
    [38, 52, 55, 57, 62],
    [28, 55, 59, 62, 66],
  ]
  for (let b = 0; b < 8; b++) {
    const at = b * bar
    const time = (n: number) => at + ((n + (n % 2 ? 0.135 : 0)) * beat) / 4
    const last = b === 7
    const [root, ...tones] = chords[b]
    const bass = sub(root),
      octave = sub(root + 12)
    const kicks = b === 0 || last ? [0, 8] : b % 2 ? [0, 6, 10] : [0, 4, 8, 12]
    kicks.forEach((n) => lay(bus, kick, time(n), 0.55))
    if (b > 0) {
      for (const n of last ? [4] : [4, 12]) {
        lay(bus, clap, time(n) + 0.008, 0.32)
        lay(bus, clap, time(n) + 0.026, 0.105, 0.68)
      }
    }
    for (let n = 0; n < 16; n++) {
      if ((last && n > 9) || (n % 2 && (b === 0 || rng() < 0.1))) continue
      const accent = n % 4 === 2
      lay(bus, hat, time(n), (accent ? 0.12 : 0.042) * (1 + 0.16 * rng()), 0.5 * rng(), accent ? 0.138 : 0.04)
    }
    if (b && !last) {
      for (const n of b % 2 ? [3, 9, 15] : [7, 13]) lay(bus, knock, time(n), 0.093, 0.55 * rng())
    }
    lay(bus, bass, at + 0.067, 0.37, 0, 0.57)
    lay(bus, octave, time(6), 0.23, 0, 0.166)
    lay(bus, bass, time(8) + 0.055, 0.35, 0, last ? 0.93 : 0.44)
    if (!last) lay(bus, octave, time(b % 2 ? 14 : 13), 0.29, 0, 0.225)
    tones.forEach((note, j) => {
      const pan = j % 2 ? 0.44 : -0.44
      lay(keys, key(note, 0), at + 0.023 + j * 0.011, 0.135, pan)
      lay(keys, key(note, 0), time(b % 2 ? 7 : 6) + j * 0.005, 0.094, -pan, 0.305)
      if (!last) lay(keys, key(note, 0), time(11) + j * 0.009, 0.114, pan, 0.47)
    })
  }
  offsets.forEach((times, section) =>
    times.forEach((t, j) => {
      const note = pitches[notes[j % notes.length]]
      const at = section * 2 * bar + t * beat
      lay(keys, key(note, station), at, 0.367, 0.12 * rng(), section === 2 ? 0.24 : 0.72)
      if (section === 2 || (section === 1 && j % 4 === 2)) {
        lay(keys, key(note + 12, 1), at + 0.165, 0.128, rng() * 0.7, 0.265)
      }
      if (section === 3) lay(keys, key(note - 12, 2), at + 0.014, 0.129, -0.24)
    }),
  )
  space(keys, 0.265)
  let dust = 0
  for (let i = 0; i < bus[0].length; ++i) {
    const pump = Math.min(1, 0.6 + (i % (hz * beat)) / (0.105 * hz))
    const fade = Math.min(1, i / 170, (bus[0].length - i) / (hz * 0.18))
    dust = dust * 0.82 + rng() * 0.18
    const noise = dust * 0.015 + (rng() > 0.9996 ? 0.06 * rng() : 0)
    for (let c = 0; c < 2; c++) {
      const s = bus[c][i] + keys[c][i] * pump + noise
      bus[c][i] = 0.965 * fade * Math.tanh(s * 1.32)
    }
  }
  return bus
}

export async function renderMix(notes: number[], station: number): Promise<Blob> {
  if (!notes.length) throw new Error('No notes to render.')
  const audio = compileMix(notes, station)
  const bytes = audio[0].length * 4
  const data = new DataView(new ArrayBuffer(44 + bytes))
  function label(offset: number, value: string) {
    for (let i = 0; i < value.length; ++i) data.setUint8(offset + i, value.charCodeAt(i))
  }
  label(0, 'RIFF')
  data.setUint32(4, bytes + 36, true)
  label(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 2, true)
  data.setUint32(24, hz, true)
  data.setUint32(28, hz * 4, true)
  data.setUint16(32, 4, true)
  data.setUint16(34, 16, true)
  label(36, 'data')
  data.setUint32(40, bytes, true)
  for (let i = 0; i < audio[0].length; ++i) {
    data.setInt16(44 + i * 4, Math.round(clamp(audio[0][i]) * 32767), true)
    data.setInt16(46 + i * 4, Math.round(clamp(audio[1][i]) * 32767), true)
  }
  return new Blob([data.buffer], { type: 'audio/wav' })
}

export class NightAudio {
  private context?: AudioContext
  private fader?: GainNode
  private resumePhrase?: () => void
  private silent = false
  private pending = new Set<ReturnType<typeof setTimeout>>()
  private voices = new Map<AudioBufferSourceNode, GainNode>()
  private samples = new Map<string, AudioBuffer>()

  get muted() {
    return this.silent
  }
  set muted(value: boolean) {
    this.silent = value
    if (this.fader && this.context) {
      this.fader.gain.setTargetAtTime(value ? 0 : 1, this.context.currentTime, 0.005)
    }
    if (!value) {
      this.unlock()
      if (this.context && this.resumePhrase) {
        this.resumePhrase()
        this.resumePhrase = undefined
      }
    }
  }

  // Call during a gesture. Visual play remains available with no audio device.
  unlock() {
    if (typeof window === 'undefined' || this.silent) return
    try {
      if (!this.context || this.context.state === 'closed') {
        const API =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!API) return
        const ctx = new API({ latencyHint: 'interactive' })
        this.context = ctx
        this.samples.clear()
        this.fader = ctx.createGain()
        // Only affect coincident hits that would otherwise overload the bus.
        const limiter = ctx.createWaveShaper()
        const curve = new Float32Array(1025)
        for (let i = 0; i < curve.length; ++i) {
          const x = (i - 512) / 512
          curve[i] =
            Math.abs(x) <= 0.9 ? x : Math.sign(x) * (0.9 + 0.098 * Math.tanh((Math.abs(x) - 0.9) * 10))
        }
        limiter.curve = curve
        this.fader.connect(limiter).connect(ctx.destination)
        const src = ctx.createBufferSource()
        src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        src.connect(this.fader)
        src.start()
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    } catch {
      /* The visual sequence uses its own clock. */
    }
  }

  private sample(id: string, build: () => Stereo) {
    if (!this.context) return
    const old = this.samples.get(id)
    if (old) return old
    const audio = build()
    const buffer = this.context.createBuffer(2, audio[0].length, hz)
    buffer.getChannelData(0).set(audio[0])
    buffer.getChannelData(1).set(audio[1])
    if (id === 'mix') return buffer
    this.samples.set(id, buffer)
    return buffer
  }

  private fire(buffer?: AudioBuffer, at?: number) {
    if (!buffer || !this.context || !this.fader) return
    const now = this.context.currentTime
    const offset = Math.max(0, now - (at ?? now))
    if (offset >= buffer.duration) return
    const src = this.context.createBufferSource()
    const envelope = this.context.createGain()
    src.buffer = buffer
    src.connect(envelope).connect(this.fader)
    src.onended = () => {
      this.voices.delete(src)
      src.disconnect()
      envelope.disconnect()
    }
    this.voices.set(src, envelope)
    src.start(Math.max(now, at ?? now), offset)
  }

  private pad(pad: number, station: number) {
    return this.sample(station + '-' + pad, () => oneShot(pad, station))
  }

  private later(delay: number, cb: () => void) {
    const id = setTimeout(() => {
      this.pending.delete(id)
      cb()
    }, delay * 1000)
    this.pending.add(id)
  }

  strike(pad: number, station: number) {
    if (this.silent) return
    this.unlock()
    this.fire(this.pad(pad, station))
  }

  cue(which: Cue) {
    if (this.silent) return
    this.unlock()
    this.fire(this.sample(which, () => soundEffect(which)))
  }

  private phrase(samples: () => [AudioBuffer | undefined, number][]) {
    // When a game starts silently, defer device access. If the player
    // unmutes mid-song, align audio to the already running pad sequence.
    if (!this.context) {
      const epoch = performance.now()
      this.resumePhrase = () => {
        const audio = samples()
        const start = (this.context?.currentTime ?? 0) + 0.055 - (performance.now() - epoch) / 1000
        audio.forEach(([sample, time]) => this.fire(sample, start + time))
      }
    } else {
      const audio = samples()
      const start = this.context.currentTime + 0.055
      audio.forEach(([sample, time]) => this.fire(sample, start + time))
    }
  }

  play(notes: number[], station: number, onNote: Flash, onDone: () => void) {
    this.stop()
    this.unlock()
    this.phrase(() => notes.map((n, i) => [this.pad(n, station), beat * i]))
    notes.forEach((n, i) => this.later(0.055 + beat * i, () => onNote(n, i)))
    this.later(0.055 + beat * notes.length, () => {
      this.resumePhrase = undefined
      onDone()
    })
  }

  mix(notes: number[], station: number, onNote: Flash, onDone: () => void) {
    this.stop()
    if (!notes.length) {
      onDone()
      return
    }
    this.unlock()
    this.phrase(() => [[this.sample('mix', () => compileMix(notes, station)), 0]])
    offsets.forEach((row, section) =>
      row.forEach((t, j) => {
        const index = j % notes.length
        this.later(0.055 + section * bar * 2 + t * beat, () => onNote(notes[index], index))
      }),
    )
    this.later(0.055 + bar * 8, () => {
      this.resumePhrase = undefined
      onDone()
    })
  }

  stop() {
    this.pending.forEach((id) => clearTimeout(id))
    this.pending.clear()
    this.resumePhrase = undefined
    const now = this.context?.currentTime ?? 0
    this.voices.forEach((envelope, src) => {
      envelope.gain.setValueAtTime(1, now)
      envelope.gain.linearRampToValueAtTime(0, now + 0.006)
      src.stop(now + 0.007)
    })
    this.voices.clear()
  }

  renderMix(notes: number[], station: number) {
    return renderMix(notes, station)
  }
}
