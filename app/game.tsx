'use client'

import { useEffect, useEffectEvent, useState, useRef, type CSSProperties, type ReactNode } from 'react'
import {
  Radio,
  Volume2,
  VolumeX,
  CircleHelp,
  Play,
  RotateCcw,
  Music2,
  Library,
  Download,
  ScanLine,
  Pause,
  X,
  Copy,
  Check,
  Shuffle,
  KeyRound,
  Disc3,
  ListMusic,
  Signal as Bars,
  Share2,
} from 'lucide-react'
import { NightAudio, renderMix } from './audio'
import { encode, decode, type Signal } from './codes'
import { poster } from './poster'
import { mountCity } from './city'

const stations = [
  { freq: '89.1', name: 'Velvet', riff: [0, 2, 1] },
  { freq: '96.4', name: 'Mirage', riff: [1, 3, 2] },
  { freq: '107.7', name: 'Afterglow', riff: [2, 0, 3] },
]
const colors = ['#ff935d', '#ff648f', '#b397ff', '#6ae7ce']
const shapes = ['Circle', 'Triangle', 'Square', 'Star']
const masks = [
  'Blue',
  'Pale',
  'Hush',
  'Echo',
  'Velvet',
  'Silent',
  'North',
  'Neon',
  'Ash',
  'Ghost',
  'Slow',
  'Lost',
  'Deep',
  'Void',
  'Cold',
  'Gold',
]
const names = [
  'Fox',
  'Cat',
  'Wave',
  'Moon',
  'Owl',
  'Crow',
  'Sky',
  'Ray',
  'Sun',
  'Iris',
  'Finch',
  'Lynx',
  'Wolf',
  'Moth',
  'Star',
  'Hare',
]
const alias = (n: number) => masks[n >> 4] + ' ' + names[n % 16]
const start = (station: number): Signal => ({ station, notes: stations[station].riff, stamps: [] })
type Phase = 'ready' | 'listen' | 'echo' | 'miss' | 'add' | 'saved' | 'finished' | 'mix'
type Popup = 'help' | 'enter' | 'board' | 'library' | 'send' | 'branch' | 'fresh' | null
type Entry = { code: string; air: boolean }
const slot = 'nw.tapes.v1'
const random = (limit: number) => crypto.getRandomValues(new Uint8Array(1))[0] % limit
const deckURL = (code: string) => location.origin + location.pathname + '#' + code
const parseCode = (v: string) => decode(v.trim().split('#').pop() || '')
const getTapes = (): Entry[] => {
  try {
    const data = JSON.parse(localStorage.getItem(slot) || '[]')
    return Array.isArray(data) ? data.filter((e) => e && decode(e.code)).slice(0, 60) : []
  } catch {
    return []
  }
}

function Shape({ i }: { i: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 44"
      className="mark"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.7"
      strokeLinejoin="round"
    >
      {i === 0 ? (
        <circle cx="22" cy="22" r="15" />
      ) : i === 1 ? (
        <path d="M22 6 40 37H4Z" />
      ) : i === 2 ? (
        <rect x="8" y="8" width="28" height="28" rx="2" />
      ) : (
        <path d="M22 3Q23 20 41 22 23 24 22 41 20 24 3 22 20 20 22 3Z" />
      )}
    </svg>
  )
}
function Scope({ live, station, light }: { live: boolean; station: number; light: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const info = useRef({ light, live, station })
  useEffect(() => {
    info.current = { light, live, station }
  }, [live, station, light])
  useEffect(() => {
    const el = canvas.current!,
      g = el.getContext('2d')
    if (!g) return
    let frame = 0,
      last = -99,
      amp = 1
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (time - last < 40) return
      last = time
      const { light, station, live } = info.current
      const t = reduce ? 0 : time / 1000
      const w = el.width,
        h = el.height
      g.clearRect(0, 0, w, h)
      amp += ((light >= 0 ? 1.05 : live ? 0.68 : 0.42) - amp) * 0.28
      g.fillStyle = light >= 0 ? colors[light] : '#ff9059'
      for (let x = 1; x < w; x += 7) {
        const u = x / w
        const wave =
          Math.sin(x * (0.063 + 0.015 * station) + t * 3.2) * 0.43 +
          Math.sin(x * 0.015 - t * 1.8) * 0.4 +
          Math.cos(x * 0.141 + t * 4) * 0.17
        const height = Math.round(
          3 + (1 - Math.cos(u * Math.PI * 2)) * 0.44 * (0.12 + Math.abs(wave)) * h * amp,
        )
        g.fillRect(x, (h - height) / 2, 4, height)
      }
    }
    draw(0)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas width="450" height="126" aria-hidden="true" className="scope" ref={canvas} />
}

function Window({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const box = ref.current!
    box.showModal()
    return () => box.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="window-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <div className="modalHead">
          <h2 id="window-title">{title}</h2>
          <button aria-label="Close" className="round" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  )
}

function StampLine({ s }: { s: Signal }) {
  const actors = [...new Set(s.stamps)]
  return (
    <div className="stamps">
      {actors.length ? actors.map((a) => <span key={a}>{alias(a)}</span>) : <span>House signal</span>}
    </div>
  )
}

export default function Game({ back }: { back?: () => void }) {
  const city = useRef<HTMLCanvasElement>(null),
    sound = useRef<NightAudio | null>(null),
    flash = useRef<ReturnType<typeof setTimeout> | null>(null)
  const player = useRef(0),
    clipTimer = useRef<ReturnType<typeof setTimeout> | null>(null),
    tries = useRef(0)
  const [current, setCurrent] = useState<Signal>(start(0)),
    [phase, setPhase] = useState<Phase>('ready')
  const [lit, setLit] = useState(-1),
    [position, setPosition] = useState(-1),
    [input, setInput] = useState(0),
    [mistakes, setMistakes] = useState(0)
  const [quiet, setQuiet] = useState(false),
    [popup, setPopup] = useState<Popup>(null),
    [error, setError] = useState(''),
    [toast, setToast] = useState('')
  const [entry, setEntry] = useState(''),
    [book, setBook] = useState<Entry[]>([]),
    [items, setItems] = useState<string[]>([])
  const [busy, setBusy] = useState(false),
    [online, setOnline] = useState(false),
    [sending, setSending] = useState(false)
  const [parent, setParent] = useState(''),
    [incoming, setIncoming] = useState(false),
    [broadcast, setBroadcast] = useState(false)
  const [copied, setCopied] = useState(''),
    [backup, setBackup] = useState('')
  const [stationTick, setStationTick] = useState(0)
  const [sideB, setSideB] = useState(false)
  const [callSign, setCallSign] = useState('')
  const { notes, station, stamps } = current,
    n = notes.length,
    code = encode(current),
    radio = stations[station]
  const done = phase === 'finished' || phase === 'mix',
    transmitting = phase === 'listen' || phase === 'mix'
  const collab = new Set(stamps).size > 1,
    remix = sideB && collab ? station + 3 : station
  const selected = book.find((b) => b.code === code)
  const announcer = stamps.length ? alias(stamps[stamps.length - 1]) : 'House signal'
  const fresh = phase === 'ready' && !incoming
  const tone = () => {
    if (!sound.current) sound.current = new NightAudio()
    return sound.current
  }
  function light(pad: number, j = -1) {
    if (flash.current) clearTimeout(flash.current)
    setLit(pad)
    setPosition(j)
    flash.current = setTimeout(() => {
      setLit(-1)
      setPosition(-1)
    }, 310)
  }
  function stop() {
    sound.current?.stop()
    if (flash.current) clearTimeout(flash.current)
    setLit(-1)
    setPosition(-1)
  }
  function notice(msg: string) {
    setToast(msg)
    if (clipTimer.current) clearTimeout(clipTimer.current)
    clipTimer.current = setTimeout(() => setToast(''), 3200)
  }
  function show(p: Popup) {
    if (transmitting) {
      stop()
      setPhase(phase === 'mix' ? 'finished' : 'ready')
    }
    setError('')
    setCopied('')
    setBackup('')
    setPopup(p)
    if (p === 'enter') setEntry('')
  }
  function remember(sig: Signal, air = false) {
    const c = encode(sig),
      prev = getTapes()
    const list = [
      { code: c, air: air || !!prev.find((e) => e.code === c)?.air },
      ...prev.filter((e) => e.code !== c),
    ].slice(0, 60)
    setBook(list)
    try {
      localStorage.setItem(slot, JSON.stringify(list))
    } catch {
      notice('Storage is off. Copy the code to keep this tape.')
    }
  }
  function receive(s: Signal, via = true, isAir = false, own = false) {
    stop()
    setSideB(false)
    setCurrent(s)
    setInput(0)
    setMistakes(0)
    tries.current = 0
    setPopup(null)
    setIncoming(via)
    setBroadcast(isAir)
    setPhase(s.notes.length === 8 ? 'finished' : own ? 'saved' : 'ready')
    setError('')
    setToast('')
    if (s.notes.length === 8) remember(s, isAir)
    try {
      history.replaceState(null, '', location.pathname + location.search + (via ? '#' + encode(s) : ''))
    } catch {}
  }
  const openHash = useEffectEvent(() => {
    if (!location.hash) {
      receive(start(0), false)
      return
    }
    const sig = parseCode(location.hash)
    if (sig) receive(sig)
    else {
      setEntry(location.hash.substring(1, 40))
      setPopup('enter')
      setError('That signal code is incomplete. Check it and try again.')
    }
  })
  useEffect(() => {
    const clean = mountCity(city.current!)
    // The server cannot read this state, so set it once after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOnline(/^https?:$/.test(location.protocol))
    player.current = random(256)
    if (player.current === 157) player.current = 158
    try {
      const stamp = localStorage.getItem('nw.mask')
      if (stamp && /^\d{1,3}$/.test(stamp) && Number(stamp) < 256) player.current = Number(stamp)
      else localStorage.setItem('nw.mask', String(player.current))
      const mute = localStorage.getItem('nw.mute') === 'y'
      setQuiet(mute)
      tone().muted = mute
    } catch {}
    setCallSign(alias(player.current))
    setBook(getTapes())
    const hash = () => openHash()
    hash()
    window.addEventListener('hashchange', hash)
    return () => {
      clean()
      sound.current?.stop()
      if (flash.current) clearTimeout(flash.current)
      if (clipTimer.current) clearTimeout(clipTimer.current)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  useEffect(() => {
    if (popup !== 'board' && popup !== 'branch') return
    if (!online) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBusy(false)
      return
    }
    const controller = new AbortController()
    setItems([])
    setBusy(true)
    const timer = setTimeout(() => controller.abort(), 9000)
    fetch('/api/relay' + (popup === 'branch' ? '?code=' + encodeURIComponent(parent) : ''), {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json() as Promise<{ items: string[] }>
      })
      .then((data) => {
        if (!Array.isArray(data.items)) throw Error()
        setItems(data.items.filter((v: string) => decode(v)))
      })
      .catch(() => {
        if (!controller.signal.aborted || controller.signal.reason !== 'closed')
          setError('The board is out of reach. Codes still work.')
      })
      .finally(() => {
        clearTimeout(timer)
        if (controller.signal.reason !== 'closed') setBusy(false)
      })
    return () => {
      clearTimeout(timer)
      controller.abort('closed')
    }
  }, [popup, parent, online])
  function mute() {
    const newValue = !quiet
    setQuiet(newValue)
    tone().muted = newValue
    if (!newValue) {
      tone().unlock()
      tone().cue('click')
    }
    try {
      localStorage.setItem('nw.mute', newValue ? 'y' : 'n')
    } catch {}
  }
  function listen() {
    const a = tone()
    a.unlock()
    stop()
    setInput(0)
    setPhase('listen')
    a.play(notes, station, light, () => {
      setLit(-1)
      setPosition(-1)
      setPhase('echo')
    })
  }
  function mix() {
    stop()
    if (phase === 'mix') {
      setPhase('finished')
      return
    }
    const a = tone()
    a.unlock()
    setPhase('mix')
    a.mix(notes, remix, light, () => {
      setPhase('finished')
      setLit(-1)
      setPosition(-1)
    })
  }
  function strike(i: number) {
    if (transmitting || popup) return
    const a = tone()
    a.unlock()
    if (phase === 'miss') return
    if (phase === 'echo') {
      if (notes[input] !== i) {
        light(i)
        a.cue('error')
        tries.current += 1
        setMistakes(tries.current)
        setPhase('miss')
        return
      }
      a.strike(i, station)
      light(i, input)
      setInput(input + 1)
      if (input + 1 === n) setPhase('add')
      return
    }
    if (phase === 'add') {
      const s = { station, notes: [...notes, i], stamps: [...stamps, player.current] }
      a.strike(i, station)
      light(i, n)
      setCurrent(s)
      setPhase(n === 7 ? 'finished' : 'saved')
      remember(s)
      setInput(0)
      setIncoming(false)
      setBroadcast(false)
      try {
        history.replaceState(null, '', '#' + encode(s))
      } catch {}
      return
    }
    a.strike(i, station)
    light(i)
  }
  function tune() {
    if (done && collab) {
      stop()
      setPhase('finished')
      setSideB(!sideB)
      tone().cue('tune')
      return
    }
    if (!fresh) {
      show('fresh')
      return
    }
    const next = (station + 1) % 3
    tone().unlock()
    tone().cue('tune')
    receive(start(next), false)
    setStationTick((x) => x + 1)
  }
  function shuffle() {
    const first = random(4),
      mid = (first + 1 + random(3)) % 4,
      last = (mid + 1 + random(3)) % 4
    tone().unlock()
    tone().cue('tune')
    receive({ station, notes: [first, mid, last], stamps: [] }, false)
  }
  async function download() {
    try {
      const blob = await renderMix(notes, remix)
      const url = URL.createObjectURL(blob),
        link = document.createElement('a')
      link.href = url
      link.download = 'Nightwire-' + code + (sideB ? '-B' : '-A') + '.wav'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 45000)
    } catch {
      notice('Could not save audio. Keep the code to play it again.')
    }
  }
  async function saveInvite() {
    try {
      const png = await poster(code, radio.freq, n, announcer)
      const url = URL.createObjectURL(png),
        link = document.createElement('a')
      link.href = url
      link.download = 'Nightwire-' + code + '.png'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 45000)
    } catch {
      setError('Could not make the image. You can still copy the code.')
    }
  }
  async function copy(v: string, key: string) {
    try {
      await navigator.clipboard.writeText(v)
      setCopied(key)
      setBackup('')
    } catch {
      setBackup(v)
    }
  }
  async function post() {
    if (!online || sending) return
    setSending(true)
    setError('')
    try {
      const r = await fetch('/api/relay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        signal: AbortSignal.timeout(9000),
      })
      if (!r.ok) throw Error()
      remember(current, true)
      setBroadcast(true)
    } catch {
      setError('Could not broadcast. Keep your code and try again later.')
    } finally {
      setSending(false)
    }
  }
  function primary() {
    if (done) {
      mix()
      return
    }
    if (phase === 'saved') {
      show('send')
      return
    }
    if (phase === 'listen') {
      stop()
      setPhase('ready')
      return
    }
    listen()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || popup) return
      if (/^[1234]$/.test(e.key)) {
        e.preventDefault()
        strike(+e.key - 1)
      }
      if (e.key === ' ' && e.target === document.body && phase !== 'add') {
        e.preventDefault()
        primary()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const stateText = {
    ready: incoming ? 'Incoming' : 'Standby',
    listen: 'Receiving',
    echo: 'Your turn',
    add: 'Signal clear',
    miss: 'Static',
    saved: 'Recorded',
    finished: 'Unlocked',
    mix: 'On air',
  }[phase]
  const message = {
    ready: incoming ? (
      <>
        <b>{announcer}</b> left {n} notes. Play them back from memory.
      </>
    ) : (
      <>Listen to {n} notes. Then tap the pads in the same order.</>
    ),
    listen: <>Watch the pads. Remember the order.</>,
    echo: <>Your turn. Tap the {n} notes you just heard.</>,
    add: (
      <>
        <b>Good ear.</b> Choose any pad to add one note.
      </>
    ),
    miss: <>Static on note {input + 1}. Listen again and start from the first note.</>,
    saved: (
      <>
        <b>{n} of 8 notes.</b> Pass it on or take the next turn.
      </>
    ),
    finished: (
      <>
        <b>{sideB ? 'Side B unlocked.' : 'Track unlocked.'}</b>{' '}
        {collab
          ? sideB
            ? 'Your crew made a second mix.'
            : 'Turn the dial to hear the hidden B-side.'
          : 'Two different call signs unlock a B-side.'}
      </>
    ),
    mix: (
      <>
        {sideB ? 'After hours' : radio.name} mix · {new Set(stamps).size}{' '}
        {new Set(stamps).size === 1 ? 'call sign' : 'call signs'} · 8 notes
      </>
    ),
  }[phase]
  const actions = {
    ready: 'Listen',
    listen: 'Stop',
    echo: 'Replay',
    miss: 'Try again',
    add: '',
    saved: 'Pass the signal',
    finished: 'Play track',
    mix: 'Stop track',
  }
  const MainIcon = transmitting
    ? Pause
    : phase === 'saved'
      ? Share2
      : phase === 'echo' || phase === 'miss'
        ? RotateCcw
        : Play
  const list = popup === 'library' ? book : items.map((code) => ({ code, air: true }))
  const onAir = !!(broadcast || selected?.air)
  return (
    <div
      className={'night' + (phase === 'mix' ? ' playing' : '') + (sideB ? ' afterhours' : '')}
      style={{ '--beat': lit === -1 ? '#6047aa' : colors[lit] } as CSSProperties}
    >
      <canvas className="sky" ref={city} aria-hidden="true" />
      <header className="utility">
        {back ? (
          <button className="station-id" style={{ pointerEvents: 'auto', minHeight: 42 }} onClick={back}>
            <Radio />
            <span>LIVE GAME</span>
          </button>
        ) : (
          <div className="station-id">
            <i />
            <span>UNDERGROUND FM</span>
          </div>
        )}
        <div className="icons">
          <button className="round" onClick={mute} aria-label={quiet ? 'Turn sound on' : 'Mute'}>
            {quiet ? <VolumeX /> : <Volume2 />}
          </button>
          <button className="round" aria-label="How to play" onClick={() => show('help')}>
            <CircleHelp />
          </button>
        </div>
      </header>
      <main>
        <div className="masthead">
          <h1>NIGHTWIRE</h1>
          <p>Echo the signal. Add a note. Pass it on.</p>
        </div>
        <section className="radio" aria-label="Pirate radio">
          <span className="rivet a" />
          <span className="rivet b" />
          <span className="rivet c" />
          <span className="rivet d" />
          <div className="upper">
            <div className="screen">
              <div className="status">
                <span>
                  <i />
                  {stateText}
                </span>
                <span>{n} / 8 NOTES</span>
              </div>
              <div className="read">
                <div className="frequency">
                  {radio.freq}
                  <small>FM</small>
                </div>
                <Scope live={transmitting} light={lit} station={station} />
              </div>
              <div className="channels" aria-label={n + ' notes of 8'}>
                {Array.from({ length: 8 }, (_, j) => {
                  const reveal =
                    phase === 'saved' ||
                    done ||
                    ((phase === 'echo' || phase === 'miss' || phase === 'add') && j < input)
                  const hue =
                    j === position && lit >= 0
                      ? colors[lit]
                      : reveal && j < n
                        ? colors[notes[j]]
                        : j < n
                          ? '#ff905a'
                          : '#492f32'
                  return (
                    <i
                      key={j}
                      className={phase === 'add' && j === n ? 'blink' : ''}
                      style={{ background: hue, boxShadow: j === position ? '0 0 10px ' + hue : 'none' }}
                    />
                  )
                })}
              </div>
            </div>
            <button
              className="tuner"
              onClick={tune}
              aria-label={done && collab ? 'Flip tape' : 'Change station'}
              title={done && collab ? 'Flip tape' : 'Change station'}
            >
              <span className="dial">
                <span
                  style={{
                    transform:
                      'rotate(' +
                      ([-53, 0, 53][station] + 360 * Math.floor(stationTick / 3) + (sideB ? 160 : 0)) +
                      'deg)',
                  }}
                />
              </span>
              <span className="dial-label">{done && collab ? (sideB ? 'Side A' : 'Side B') : 'Tune'}</span>
            </button>
          </div>
          <div className="instruction" aria-live="polite">
            <p>{message}</p>
          </div>
          <div className="pads">
            {shapes.map((shape, i) => (
              <button
                key={shape}
                data-pad={i}
                className={'pad ' + (lit === i ? 'on' : '') + (phase === 'miss' && lit === i ? ' wrong' : '')}
                style={{ '--led': colors[i] } as CSSProperties}
                aria-label={shape + ', key ' + (i + 1)}
                aria-disabled={transmitting || phase === 'miss'}
                onClick={() => strike(i)}
              >
                <Shape i={i} />
                <span>{i + 1}</span>
              </button>
            ))}
          </div>
          <div className="controls">
            {phase === 'add' ? (
              <div className="recording">
                <i /> Pick note {n + 1}
              </div>
            ) : (
              <button className="go" onClick={primary}>
                <MainIcon size={18} fill={MainIcon === Play ? 'currentColor' : 'none'} />
                {actions[phase]}
              </button>
            )}
            {phase === 'saved' ? (
              <button
                className="aux"
                onClick={() => {
                  setMistakes(0)
                  tries.current = 0
                  listen()
                }}
              >
                Keep playing
              </button>
            ) : done ? (
              <button className="aux" onClick={() => show('send')}>
                <Share2 />
                Pass on
              </button>
            ) : (
              <button className="aux" onClick={() => show('enter')}>
                <KeyRound />
                Enter code
              </button>
            )}
          </div>
          <div className="print">
            <div className="grille" />
            <span>
              {done
                ? radio.name + (sideB ? ' • SIDE B' : ' • SIDE A')
                : phase === 'miss'
                  ? 'RETRIES • ' + mistakes
                  : '8 NOTES UNLOCK A TRACK'}
            </span>
            <div className="grille" />
          </div>
        </section>
        <nav>
          <button onClick={() => show('board')}>
            <Radio />
            Open air
          </button>
          <button onClick={() => show('library')}>
            <Library />
            My tapes
          </button>
          <button onClick={() => (fresh ? shuffle() : show('fresh'))}>
            <Shuffle />
            New signal
          </button>
        </nav>
        {done && (
          <button className="download" onClick={download}>
            <Download size={17} /> Save track as WAV
          </button>
        )}
      </main>
      {toast && !popup && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {popup && (
        <Window
          title={
            {
              help: 'How to play',
              enter: 'Enter a code',
              board: 'Open air',
              library: 'My tapes',
              send: done ? 'Pass the track' : 'Pass the signal',
              branch: 'Signal trail',
              fresh: 'Tune out?',
            }[popup]
          }
          close={() => {
            if (!sending) show(null)
          }}
        >
          {popup === 'help' && (
            <>
              <p>
                A pirate station starts a melody. Take it from three notes to eight. Each turn can belong to a
                different person.
              </p>
              <ol>
                <li>
                  <b>Listen.</b> Watch which pads light up.
                </li>
                <li>
                  <b>Echo.</b> Tap them in order. The timing is up to you. You can replay the signal.
                </li>
                <li>
                  <b>Add one note.</b> Pick any pad. Pass the code to someone else or keep playing.
                </li>
              </ol>
              <p>
                At eight notes you unlock a track. Two different call signs unlock a hidden second mix. Turn
                the dial to flip the tape. Send the final code back to your crew.
              </p>
              <p className="dim">
                Turn the dial for a different sound. You can use keys 1 to 4 and play on mute. Each browser
                gets a random call sign. Yours is {callSign}.
              </p>
              <button className="go" onClick={() => show(null)}>
                Got it
              </button>
            </>
          )}
          {popup === 'enter' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const s = parseCode(entry)
                if (s) receive(s)
                else setError('Check the code. One or more characters are missing or wrong.')
              }}
            >
              <label htmlFor="code">Paste a Nightwire code or an invitation link.</label>
              <input
                id="code"
                value={entry}
                onChange={(e) => {
                  setEntry(e.target.value)
                  setError('')
                }}
                placeholder="Signal code"
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={512}
              />
              <button className="go" type="submit">
                <ScanLine />
                Tune in
              </button>
            </form>
          )}
          {popup === 'fresh' && (
            <>
              <p>
                {phase === 'saved' || done
                  ? 'Your recording stays in My tapes.'
                  : 'This will end the current turn.'}{' '}
                Pick a station to start a new signal.
              </p>
              <div className="rows">
                {stations.map((r, i) => (
                  <button
                    className="row"
                    key={r.freq}
                    onClick={() => {
                      tone().unlock()
                      tone().cue('tune')
                      receive(start(i), false)
                    }}
                  >
                    <Radio />
                    <span>{r.name}</span>
                    <small>{r.freq} FM</small>
                  </button>
                ))}
              </div>
              <button className="aux wide" onClick={shuffle}>
                <Shuffle />
                Random melody
              </button>
            </>
          )}
          {popup === 'send' && (
            <>
              <div className="ticket">
                <div>
                  <span>{radio.freq} FM</span>
                  <span>{n} / 8 NOTES</span>
                </div>
                <b>{code}</b>
                <StampLine s={current} />
              </div>
              <p>
                {done
                  ? 'Anyone with a copy of Nightwire can play this track with the code.'
                  : 'Pass this code to someone with Nightwire. Two different call signs unlock a hidden B-side at eight notes.'}
              </p>
              <div className="controls">
                <button className="go" onClick={() => copy(code, 'code')}>
                  {copied === 'code' ? <Check /> : <Copy />}
                  {copied === 'code' ? 'Copied' : 'Copy code'}
                </button>
                {online && (
                  <button className="aux" onClick={() => copy(deckURL(code), 'link')}>
                    {copied === 'link' ? <Check /> : <Share2 />}
                    {copied === 'link' ? 'Copied' : 'Copy link'}
                  </button>
                )}
              </div>
              <button className="save-invite" onClick={saveInvite}>
                <Download />
                Save invitation image
              </button>
              {backup && (
                <label>
                  Copy this text
                  <input readOnly value={backup} onFocus={(e) => e.target.select()} />
                </label>
              )}
              {online && (
                <>
                  <p className="dim">
                    Anyone with the link can play your melody. Broadcasting also puts it and the call signs
                    on the public board.
                  </p>
                  {onAir ? (
                    <p className="good">
                      <Check size={18} /> {done ? 'Returned to the trail' : 'On the board'}
                    </p>
                  ) : (
                    <button disabled={sending} className="aux wide" onClick={post}>
                      <Radio />
                      {sending ? 'Sending…' : done ? 'Return track to the trail' : 'Broadcast to Open air'}
                    </button>
                  )}
                </>
              )}
            </>
          )}
          {(popup === 'board' || popup === 'library' || popup === 'branch') && (
            <>
              <p>
                {popup === 'library'
                  ? online
                    ? 'Your last 60 recordings on this device. Check Trail to hear what other players broadcast from your tape.'
                    : 'Your last 60 recordings on this device. Open a tape to play it or pass it on.'
                  : popup === 'branch'
                    ? 'Later broadcasts that build on this melody.'
                    : online
                      ? 'Pick up a recent signal from another radio. Each one can grow into different tracks.'
                      : 'The portable copy works with codes. The shared board needs the hosted game.'}
              </p>
              {popup !== 'library' && !online ? (
                <button className="go" onClick={() => show('enter')}>
                  Enter a code
                </button>
              ) : popup !== 'library' && busy ? (
                <p className="dim">Tuning in…</p>
              ) : (
                <>
                  {!list.length && !error && (
                    <div className="empty">
                      <Disc3 size={33} />
                      <b>
                        {popup === 'library'
                          ? 'No tapes yet'
                          : popup === 'branch'
                            ? 'No new broadcasts yet'
                            : 'Quiet on the air'}
                      </b>
                      <p>
                        {popup === 'library'
                          ? 'Echo a signal and add a note to save your first tape.'
                          : popup === 'branch'
                            ? 'Check back after someone broadcasts a longer version.'
                            : 'Add a note to a signal. Use Pass the signal to put it on air.'}
                      </p>
                      <button className="go" onClick={() => show(null)}>
                        Back to radio
                      </button>
                    </div>
                  )}
                  <div className="rows">
                    {list.map((e) => {
                      const s = decode(e.code)!,
                        complete = s.notes.length === 8
                      return (
                        <div className="row" key={e.code}>
                          <button
                            className="take"
                            onClick={() => receive(s, true, e.air, popup === 'library')}
                          >
                            {complete ? <Music2 /> : <Bars />}
                            <span>
                              {stations[s.station].name} · {complete ? 'Track' : s.notes.length + ' notes'}
                              <small>{e.code}</small>
                            </span>
                          </button>
                          {popup === 'library' && online && !complete ? (
                            <button
                              className="trail"
                              onClick={() => {
                                setParent(e.code)
                                show('branch')
                              }}
                            >
                              <ListMusic size={18} />
                              Trail
                            </button>
                          ) : (
                            <button
                              className="trail"
                              onClick={() => receive(s, true, e.air, popup === 'library')}
                            >
                              {complete ? 'Open' : 'Tune in'}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </>
          )}
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
        </Window>
      )}
    </div>
  )
}
