'use client'
import { useState, useEffect, useEffectEvent, useRef, type CSSProperties } from 'react'
import {
  Radio,
  VolumeX,
  Volume2,
  CircleHelp,
  Copy,
  Check,
  Headphones,
  RadioTower,
  Disc3,
  Link2,
  X,
  Plus,
  ScanLine,
  Pause,
  Play,
  Download,
  Repeat2,
  Unplug,
  CassetteTape,
} from 'lucide-react'
import { NightAudio, renderMix } from './audio'
import { mountCity } from './city'
import { useRoom } from './useRoom'
import { LIVE_RULES as rules } from './liveTypes'
import { episodes } from './questions'
import { tapeCode, unpackTape } from './tape'
import Game from './game'
import { decode } from './codes'
import Friends from './friends'
import { Cassette } from './Cassette'
import { friendHash, readFriend, type FriendPage } from './friendCode'

const preset = episodes.map((_, i) =>
  tapeCode(
    i,
    [
      [0, 1, 1, 0, 1, 0],
      [1, 1, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 0],
      [0, 1, 1, 0, 0, 1],
      [0, 0, 0, 1, 0, 1],
      [1, 0, 1, 1, 0, 1],
      [0, 0, 1, 0, 1, 0],
      [1, 1, 0, 1, 0, 1],
    ][i],
  ),
)
const empty = () => Array(6).fill(-1) as number[]
const total = rules.roundMs * rules.rounds
type Recording = { seed: number; choices: number[]; mine: number[]; start: number; code: string }
type Panel = 'code' | 'help' | 'tapes' | 'leave' | 'result' | null
const num = (n: number) => String(Math.max(0, Math.ceil(n / 1000))).padStart(2, '0')
function Crowns({ active = false }) {
  return (
    <div className={'avatars' + (active ? ' together' : '')} aria-hidden="true">
      <span className="face leftface">
        <i />
        <i />
      </span>
      <div className="pulse">
        {Array.from({ length: 41 }, (_, i) => (
          <i
            key={i}
            style={{
              height: Math.round(6 + Math.sin(i * 1.87 + 0.84) ** 2 * 28 + 6 * Math.sin(i * 0.82)),
              animationDelay: -(i * 11) / 100 + 's',
              animationDuration: (active ? 1.15 : 2.1) + 's',
            }}
          />
        ))}
      </div>
      <span className="face rightface">
        <i />
        <i />
      </span>
    </div>
  )
}
export default function Encounter() {
  const room = useRoom()
  const [friend, setFriend] = useState<FriendPage | null>(null)
  const [radio, setRadio] = useState(false),
    [popup, setPopup] = useState<Panel>(null)
  const remote = typeof window === 'undefined' || ['https:', 'http:'].includes(window.location.protocol)
  const [rec, setRec] = useState<Recording | null>(null),
    [time, setTime] = useState(0),
    [muted, setMuted] = useState(false)
  const [error, setError] = useState(''),
    [value, setValue] = useState(''),
    [copied, setCopied] = useState(''),
    [manual, setManual] = useState('')
  const [playing, setPlaying] = useState(false),
    [lit, setLit] = useState(-1)
  const audio = useRef<NightAudio | null>(null),
    sky = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDialogElement>(null),
    last = useRef('')
  const sound = () => audio.current ?? (audio.current = new NightAudio())
  const live = room.state,
    paired = !!rec || room.mode === 'paired',
    waiting = !rec && ['waiting', 'connecting'].includes(room.mode)
  const start = rec?.start ?? live?.start ?? 0,
    elapsed = (rec ? time : room.now) - start
  const [endedEarly, setEndedEarly] = useState(0)
  const over = paired && elapsed >= total && endedEarly !== start,
    down = paired && elapsed < 0
  const lost = !rec && (room.mode === 'lost' || (!!live?.otherLeft && !over))
  const round = Math.max(0, Math.min(5, Math.floor(elapsed / rules.roundMs))),
    inRound = elapsed - round * rules.roundMs
  const reveal = inRound >= rules.chooseMs,
    againFor = total + rules.rematchMs - elapsed
  const ep = (rec?.seed ?? live?.seed ?? 0) % episodes.length,
    scenario = episodes[ep],
    [prompt, a, b] = scenario.scenes[round]
  const mine = rec?.mine ?? live?.me ?? empty(),
    theirs = rec?.choices ?? live?.them ?? empty()
  const known = reveal && (!!rec || (live?.now ?? 0) - start >= round * rules.roundMs + rules.chooseMs)
  const hit = (i: number) => mine[i] !== -1 && mine[i] === theirs[i],
    past = (i: number) => i < round || (i === round && known) || over
  const points = mine.reduce((s, _, i) => s + (past(i) && hit(i) ? 1 : 0), 0)
  const me = mine[round],
    them = theirs[round]
  const canChoose = paired && !lost && !down && !over && !reveal && me === -1 && room.pending === -1 && !popup
  const scoreCode = tapeCode(ep, mine)
  const mixNotes = [
    0,
    2,
    ...mine.map((v, i) => (v === -1 || theirs[i] === -1 ? i % 4 : ([0, 2, 3][v + theirs[i]] + (i % 2)) % 4)),
  ]
  const instrument = (ep % 3) + (points >= 4 ? 3 : 0)
  function dialog(d: Panel) {
    setPopup(d)
    setCopied('')
    setManual('')
    setError('')
    if (d === 'code') setValue('')
  }
  function stop() {
    audio.current?.stop()
    setPlaying(false)
    setLit(-1)
  }
  function resetURL(hash = '') {
    try {
      history.replaceState(null, '', location.pathname + location.search + hash)
    } catch {}
  }
  function home() {
    room.leave()
    stop()
    setFriend(null)
    setRec(null)
    resetURL()
    setRadio(false)
    dialog(null)
    last.current = ''
  }
  function openFriend(page: FriendPage) {
    home()
    resetURL(page === 'make' ? '#make' : friendHash(page))
    setFriend(page)
  }
  function makeTape() {
    openFriend('make')
    sound().cue('click')
  }
  function begin(op: 'find' | 'join' | 'create', key = '') {
    home()
    sound().unlock()
    sound().cue('tune')
    room.begin(op, key)
  }
  function tape(raw: string) {
    const t = unpackTape(raw, episodes.length)
    if (!t) {
      setError('Check the tape code and try again.')
      return
    }
    home()
    sound().unlock()
    sound().cue('click')
    const now = Date.now()
    setTime(now)
    setRec({ ...t, code: tapeCode(t.seed, t.choices), start: now + rules.countdownMs, mine: empty() })
  }
  function loadKey(raw: string) {
    const personal = readFriend(raw)
    if (personal) {
      openFriend(personal)
      return
    }
    const key = raw.trim().toUpperCase().split('#').pop()!.replace(/\s/g, '')
    if (key.startsWith('NW-')) {
      setError('Check the tape code. Use NW- and all four characters.')
      return
    }
    if (unpackTape(key, episodes.length)) {
      tape(key)
      return
    }
    if (key.includes('-') && decode(key)) {
      home()
      resetURL('#' + key)
      setRadio(true)
      return
    }
    const id = key.replace(/^ROOM-/, '')
    if (remote && /^[2-9BCDFGHJKMNPQRSTVWXYZ]{6}$/.test(id)) {
      begin('join', id)
      return
    }
    if (decode(key)) {
      home()
      resetURL('#' + key)
      setRadio(true)
      return
    }
    setError('That code did not tune in. Check the characters and try again.')
  }
  function choose(i: number) {
    if (!canChoose) return
    sound().strike(i ? 3 : 0, ep % 3)
    if (rec) setRec({ ...rec, mine: mine.map((v, j) => (j === round ? i : v)) })
    else room.pick(round, i)
  }
  function toggle() {
    const m = !muted
    setMuted(m)
    sound().muted = m
    try {
      localStorage.setItem('nw.mute', m ? 'y' : 'n')
    } catch {}
    if (!m) {
      sound().unlock()
      sound().cue('click')
    }
  }
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setManual('')
    } catch {
      setManual(text)
    }
  }
  function track() {
    if (playing) {
      stop()
      return
    }
    const synth = sound()
    synth.unlock()
    setPlaying(true)
    synth.mix(
      mixNotes,
      instrument,
      (i) => setLit(i),
      () => {
        setPlaying(false)
        setLit(-1)
      },
    )
  }
  async function download() {
    try {
      const url = URL.createObjectURL(await renderMix(mixNotes, instrument)),
        link = document.createElement('a')
      link.download = 'Nightwire-' + scenario.title.replace(/[^a-z0-9]+/gi, '-') + '.wav'
      link.href = url
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch {
      setError('The download failed. Try again.')
    }
  }
  const syncVolume = useEffectEvent(() => {
    try {
      const muted = localStorage.getItem('nw.mute') === 'y'
      setMuted(muted)
      sound().muted = muted
    } catch {}
  })
  useEffect(() => {
    if (radio) return
    const unmountCity = mountCity(sky.current!)
    let active = true
    queueMicrotask(() => {
      if (active) syncVolume()
    })
    return () => {
      active = false
      unmountCity()
    }
  }, [radio])
  const check = useEffectEvent((event?: HashChangeEvent) => {
    const raw = location.hash.slice(1)
    const hash = raw.toUpperCase()
    if (hash === 'MAKE') {
      openFriend('make')
      return
    }
    if (hash.startsWith('NW-')) {
      const personal = readFriend(raw)
      if (personal) openFriend(personal)
      else {
        home()
        dialog('code')
        setValue(raw.split('~')[0].slice(0, 12))
        setError('This tape link is incomplete. Enter the code from the invitation.')
      }
      return
    }
    if (event && !hash) {
      home()
      return
    }
    if (decode(hash)) {
      setFriend(null)
      setRadio(true)
      return
    }
    if (unpackTape(hash, episodes.length) || /^ROOM-[A-Z0-9]{6}$/.test(hash)) {
      setFriend(null)
      setRadio(false)
      setValue(hash)
      setPopup('code')
    }
  })
  useEffect(() => {
    // Read the opening link once the radio and room listeners are ready.
    let active = true
    queueMicrotask(() => {
      if (active) check()
    })
    window.addEventListener('hashchange', check)
    return () => {
      active = false
      window.removeEventListener('hashchange', check)
      audio.current?.stop()
    }
  }, [])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    if (popup) {
      if (!el.open) el.showModal()
    } else el.close()
  }, [popup, radio])
  if (lost && paired && start && endedEarly !== start) setEndedEarly(start)
  if ((over && popup === 'leave') || (down && popup === 'result')) dialog(null)
  if (down && playing) {
    setPlaying(false)
    setLit(-1)
  }
  const recorded = !!rec
  useEffect(() => {
    if (!recorded || over) return
    const tick = window.setInterval(() => setTime(Date.now()), 80)
    return () => window.clearInterval(tick)
  }, [recorded, over])
  const onPhaseChange = useEffectEvent(() => {
    if (!paired) return
    const id =
      start +
      '-' +
      round +
      '-' +
      (over ? 'end' : down ? 'down' : reveal ? (known ? 'known' : 'wait') : 'choose')
    if (id === last.current) return
    last.current = id
    if (lost) return
    if (over) {
      sound().cue('win')
    } else if (down) {
      sound().stop()
      sound().cue('tune')
    } else if (!reveal) sound().cue('click')
    else if (known) sound().strike(hit(round) ? 3 : 1, ep % 3)
  })
  useEffect(() => {
    onPhaseChange()
  }, [paired, round, reveal, known, over, down, lost, start])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!canChoose || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (['1', 'a', 'A'].includes(e.key)) choose(0)
      if (['2', 'b', 'B'].includes(e.key)) choose(1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  if (radio) return <Game back={home} />
  const invite = (s: string) => (
    <div className="passbox">
      <strong>{s}</strong>
      <div>
        <button onClick={() => copy(s, 'code')}>
          {copied === 'code' ? <Check /> : <Copy />}
          {copied === 'code' ? 'Copied' : 'Copy code'}
        </button>
        {remote && (
          <button
            onClick={() =>
              copy(
                location.origin + location.pathname + '#' + (s.startsWith('FM-') ? s : 'ROOM-' + s),
                'link',
              )
            }
          >
            {copied === 'link' ? <Check /> : <Link2 />}
            {copied === 'link' ? 'Copied' : 'Copy link'}
          </button>
        )}
      </div>
      {manual && (
        <input
          autoFocus
          readOnly
          aria-label="Copy this text"
          onFocus={(e) => e.target.select()}
          value={manual}
        />
      )}
    </div>
  )
  const dots = (
    <div className="dots" aria-label={points + ' matches'}>
      {mine.map((_, i) => (
        <i key={i} className={past(i) ? (hit(i) ? 'yes' : 'no') : round === i ? 'now' : ''} />
      ))}
    </div>
  )
  const dial = (
    <div className="dials">
      <div>
        <i />
        {waiting ? 'Scanning' : over ? 'Sign off' : paired ? (rec ? 'Recorded' : 'Live') : 'Night shift'}
      </div>
      <span>{paired ? scenario.title : '60 SEC'}</span>
    </div>
  )
  function output() {
    if (lost)
      return (
        <>
          <Unplug className="bigicon" />
          <h2>Signal lost</h2>
          <p>
            {live?.otherLeft
              ? 'The other person left the frequency.'
              : room.error || 'Try another frequency.'}
          </p>
          <div className="controls">
            <button className="go" onClick={() => begin('find')}>
              Find someone
            </button>
            <button className="aux" onClick={home}>
              End session
            </button>
          </div>
        </>
      )
    if (waiting)
      return (
        <>
          <div className="glass">
            {dial}
            <Crowns active />
            <div className="waitingtitle">{live?.mode === 'invite' ? 'Room open' : 'Listening…'}</div>
          </div>
          {live?.mode === 'invite' ? (
            <>
              <p>Send the link or code to one friend. Stay here until they join.</p>
              {invite(live.room)}
              <p className="fine">The first person to join gets the other seat.</p>
            </>
          ) : (
            <>
              <p>
                {room.slow
                  ? 'Trying to reconnect…'
                  : live
                    ? 'No match yet. Stay here or try a recording.'
                    : 'Checking the live frequency…'}
              </p>
              <p className="fine">Keep this tab open. The countdown starts when another player connects.</p>
            </>
          )}
          <div className="controls">
            <button className="aux" onClick={home}>
              Cancel
            </button>
            <button className="go" onClick={() => tape(preset[0])}>
              <CassetteTape />
              Play a tape
            </button>
          </div>
        </>
      )
    if (!paired)
      return (
        <>
          <div className="glass">
            {dial}
            <Crowns />
            <div className="bigtime">
              01<span>:</span>00
            </div>
            <div className="screen-caption">Six choices · No talking</div>
          </div>
          <div className="mission">
            <h2>Can you get in sync?</h2>
            <p>Match the other player’s answers in four of six rounds to unlock a secret mix.</p>
          </div>
          {remote ? (
            <div className="controls">
              <button className="go" onClick={() => begin('find')}>
                <RadioTower />
                Find someone
              </button>
              <button className="aux" onClick={() => begin('create')}>
                <Plus />
                Invite a friend
              </button>
            </div>
          ) : (
            <div className="controls">
              <button className="go" onClick={() => tape(preset[0])}>
                <Play />
                Play a tape
              </button>
              <button className="aux" onClick={() => dialog('code')}>
                <ScanLine />
                Enter code
              </button>
            </div>
          )}
          <button className="makeTape" onClick={makeTape} aria-label="Make a tape">
            <span className="miniTape">
              <Cassette theme={0} />
            </span>
            <span>
              Make a tape<small>How well do they know you?</small>
            </span>
            <span className="grille" />
          </button>
        </>
      )
    if (down)
      return (
        <>
          <div className="glass">
            {dial}
            <Crowns active />
            <div className="bigtime">{num(-elapsed)}</div>
            <div className="screen-caption">{rec ? 'Tape ready' : 'Connected'}</div>
          </div>
          <div className="mission">
            <h2>
              {rec
                ? rec.code === preset[0] || rec.code === preset[4]
                  ? 'Ghost Moth’s tape'
                  : 'A recorded minute'
                : 'You found each other.'}
            </h2>
            <p>Pick A or B in seven seconds. Match four times to unlock the secret mix.</p>
          </div>
        </>
      )
    if (over)
      return (
        <>
          <div className={'glass score ' + (points >= 4 ? 'win' : '')}>
            {dial}
            {dots}
            <div className="bigtime">
              {points}
              <small> / 6</small>
            </div>
            <div className="screen-caption">{points >= 4 ? 'Secret mix unlocked' : 'Choices in sync'}</div>
          </div>
          <div className="mission">
            <h2>
              {points === 6
                ? 'Same wavelength.'
                : points >= 4
                  ? 'You found the signal.'
                  : points === 0
                    ? 'Ships in the night.'
                    : 'You made a duet.'}
            </h2>
            <p>Both sets of choices shaped this track.</p>
          </div>
          <div className="controls">
            <button className="go" onClick={track}>
              {playing ? <Pause /> : <Headphones />}
              {playing ? 'Stop' : points >= 4 ? 'Play secret mix' : 'Play duet'}
            </button>
            <button className="aux" onClick={() => dialog('result')}>
              <CassetteTape />
              Pass my tape
            </button>
          </div>
          <div className="after">
            {!rec && againFor > 0 && !live?.otherLeft ? (
              <button disabled={live?.again} onClick={room.again}>
                <Repeat2 />
                {live?.again
                  ? 'Waiting for their answer'
                  : live?.otherAgain
                    ? 'They want an encore. Join?'
                    : 'Another minute together?'}{' '}
                · {num(againFor)}s
              </button>
            ) : (
              <button onClick={home}>Back to the dial</button>
            )}
          </div>
        </>
      )
    return (
      <>
        <div className={'glass mini ' + (known && hit(round) ? 'win' : '')}>
          {dial}
          <div className="runner">
            <div className="clock">{elapsed < 1000 ? '01:00' : '00:' + num(total - elapsed)}</div>
            {dots}
            <div className="points">{points} / 6</div>
          </div>
          <div className="timebar">
            <i
              style={{
                width:
                  (reveal ? (rules.roundMs - inRound) / 3000 : (rules.chooseMs - inRound) / rules.chooseMs) *
                    100 +
                  '%',
              }}
            />
          </div>
        </div>
        <div className="story" key={round}>
          <div className="cap">Choice {round + 1} of 6</div>
          <h2>{prompt}</h2>
        </div>
        <div className="options">
          {[a, b].map((label, i) => {
            const chooseMe = me === i || room.pending === i,
              chooseThem = known && them === i
            return (
              <button
                key={i}
                className={'answer ' + (chooseMe ? 'chosen ' : '') + (chooseThem ? 'taken' : '')}
                disabled={!canChoose}
                onClick={() => choose(i)}
              >
                <span className="letter">{i ? 'B' : 'A'}</span>
                <span>{label}</span>
                <small>{chooseMe && chooseThem ? 'BOTH' : chooseMe ? 'YOU' : chooseThem ? 'THEM' : ''}</small>
              </button>
            )
          })}
        </div>
        <div className="feedback" role="status">
          {room.slow
            ? 'Reconnecting…'
            : reveal
              ? known
                ? me === -1 || them === -1
                  ? 'No answer in time'
                  : hit(round)
                    ? 'In sync!'
                    : 'Different choices'
                : 'Revealing…'
              : me !== -1
                ? rec
                  ? 'Choice locked'
                  : live?.theirPick
                    ? 'Both choices locked'
                    : 'Waiting for their choice…'
                : room.pending !== -1
                  ? 'Sending…'
                  : live?.theirPick
                    ? 'They chose. Your turn.'
                    : 'Choose before the line runs out.'}
        </div>
      </>
    )
  }
  return (
    <div
      className={'night encounter ' + (paired ? 'engaged ' : '') + (playing ? 'playing' : '')}
      style={{ '--beat': ['#ff935d', '#ff648f', '#b397ff', '#6ae7ce'][lit] || '#8856fa' } as CSSProperties}
    >
      <canvas className="sky" ref={sky} aria-hidden="true" />
      <header className="utility">
        <div className="station-id">
          <i />
          <span>UNDERGROUND FM</span>
        </div>
        <div className="icons">
          <button className="round" aria-label={muted ? 'Turn sound on' : 'Mute'} onClick={toggle}>
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          {friend ? (
            <button className="round" onClick={home} aria-label="Close tape">
              <X />
            </button>
          ) : paired || waiting ? (
            <button
              className="round"
              onClick={() => (over || lost || waiting ? home() : dialog('leave'))}
              aria-label="Leave session"
            >
              <X />
            </button>
          ) : (
            <button className="round" onClick={() => dialog('help')} aria-label="How to play">
              <CircleHelp />
            </button>
          )}
        </div>
      </header>
      <main>
        <div className="masthead">
          <h1>NIGHTWIRE</h1>
          <p>
            {friend
              ? 'Six choices. One minute.'
              : rec
                ? 'A minute on tape.'
                : remote
                  ? 'One stranger. One minute.'
                  : 'One minute. Two signals.'}
          </p>
        </div>
        {friend ? (
          <Friends
            key={friend === 'make' ? 'make' : friendHash(friend)}
            page={friend}
            sound={sound}
            exit={home}
            make={makeTape}
          />
        ) : (
          <>
            <section className="radio livebox" aria-label="Nightwire live">
              <span className="rivet a" />
              <span className="rivet b" />
              <span className="rivet c" />
              <span className="rivet d" />
              {output()}
            </section>
            {!paired && !waiting && !lost ? (
              <nav>
                {remote && (
                  <button onClick={() => dialog('code')}>
                    <ScanLine />
                    Enter code
                  </button>
                )}
                <button onClick={() => dialog('tapes')}>
                  <CassetteTape />
                  {remote ? 'Play a tape' : 'More tapes'}
                </button>
                <button
                  onClick={() => {
                    home()
                    setRadio(true)
                  }}
                >
                  <Radio />
                  Music relay
                </button>
              </nav>
            ) : over ? (
              <nav>
                <button onClick={download}>
                  <Download />
                  Save audio
                </button>
                <button onClick={home}>
                  <Radio />
                  New game
                </button>
              </nav>
            ) : null}
          </>
        )}
      </main>
      <dialog
        ref={stage}
        onCancel={() => dialog(null)}
        onClick={(e) => {
          if (e.target === stage.current) dialog(null)
        }}
        aria-labelledby="panel"
      >
        {popup && (
          <article>
            <div className="modalHead">
              <h2 id="panel">
                {
                  {
                    help: 'How to play',
                    code: 'Tune in',
                    tapes: 'Recorded minutes',
                    leave: 'Leave this minute?',
                    result: 'Pass your tape',
                  }[popup]
                }
              </h2>
              <button className="round" aria-label="Close" onClick={() => dialog(null)}>
                <X />
              </button>
            </div>
            {popup === 'help' && (
              <>
                <p>
                  {remote
                    ? 'Two radios share a frequency for 60 seconds. Invite a friend or find a stranger. No account needed.'
                    : 'This portable copy plays recorded choices. The hosted version also pairs two players live.'}
                </p>
                <ol>
                  <li>Pick one of two answers within seven seconds.</li>
                  <li>After each choice you get three seconds to see what the other person picked.</li>
                  <li>Six choices become a duet. Match four to unlock a secret mix.</li>
                </ol>
                <p>
                  Select Make a tape to record six choices for a friend. They have 60 seconds to guess your
                  answers. Select Music relay to build an eight-note track by ear.
                </p>
                <button className="go" onClick={() => dialog(null)}>
                  Got it
                </button>
              </>
            )}
            {popup === 'code' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  loadKey(value)
                }}
              >
                {unpackTape(value, episodes.length) ? (
                  <p>
                    <b>{episodes[unpackTape(value, episodes.length)!.seed].title}</b> · 60 seconds
                    <br />
                    Match four of the six recorded choices.
                  </p>
                ) : (
                  <label htmlFor="join">
                    Enter {remote ? 'a room, tape or signal code' : 'a tape or signal code'}.
                  </label>
                )}
                <input
                  id="join"
                  aria-label="Code or link"
                  value={value}
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="characters"
                  maxLength={512}
                  onChange={(e) => {
                    setValue(e.target.value)
                    setError('')
                  }}
                  placeholder="Code or link"
                />
                <button className="go">
                  {unpackTape(value, episodes.length) ? 'Play recording' : 'Tune in'}
                </button>
              </form>
            )}
            {popup === 'tapes' && (
              <>
                <p>
                  Play against recorded choices. Each tape runs for one minute. These tapes play without a
                  live partner.
                </p>
                <div className="rows">
                  {episodes.map((episode, i) => (
                    <button key={i} className="row" onClick={() => tape(preset[i])}>
                      <Disc3 />
                      <span>{episode.title}</span>
                      <small>{i === 0 || i === 4 ? 'Ghost Moth' : 'House tape'}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {popup === 'leave' && (
              <>
                <p>The timer will keep running. If you leave, this session ends for both players.</p>
                <div className="controls">
                  <button className="go" onClick={() => dialog(null)}>
                    Stay
                  </button>
                  <button className="aux" onClick={home}>
                    Leave
                  </button>
                </div>
              </>
            )}
            {popup === 'result' && (
              <>
                {mine.some((v) => v >= 0) ? (
                  <>
                    <p>
                      Can someone match four of your choices? This code carries your picks from{' '}
                      <b>{scenario.title}</b>.
                    </p>
                    {invite(scoreCode)}
                    <p className="dim">
                      {remote
                        ? 'Anyone with this link or code can play against your recorded choices.'
                        : 'Choose Enter code on another copy of Nightwire.'}
                    </p>
                  </>
                ) : (
                  <p>You need to make at least one choice to pass a tape.</p>
                )}
              </>
            )}
            {error && (
              <p className="warn" role="alert">
                {error}
              </p>
            )}
          </article>
        )}
      </dialog>
    </div>
  )
}
