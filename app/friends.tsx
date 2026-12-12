'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Check,
  Copy,
  Download,
  Headphones,
  Link2,
  Pause,
  Play,
  Radio,
  Share2,
  Undo2,
  CassetteTape,
  RotateCcw,
} from 'lucide-react'
import type { NightAudio } from './audio'
import { friendStories } from './friendStories'
import { friendCode, friendHash, nickname, type FriendPage, type FriendTape } from './friendCode'
import { Cassette } from './Cassette'
import { makeCard } from './friendArt'

type Highlight = { score: number; prompt: string; picked: string; guessed: string }
type Sound = () => NightAudio
const duration = 60_000
const revealMs = 1800

function dial(status: string, title: string) {
  return (
    <div className="dials">
      <div>
        <i />
        {status}
      </div>
      <span>{title}</span>
    </div>
  )
}

function useKeys(choose: (n: number) => void) {
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement) return
      if (/^[1a]$/i.test(e.key)) choose(0)
      if (/^[2b]$/i.test(e.key)) choose(1)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [choose])
}

function Scene({
  story,
  index,
  choose,
  selected,
  actual,
  caption,
}: {
  story: number
  index: number
  choose: (n: number) => void
  selected?: number
  actual?: number
  caption: string
}) {
  const [prompt, ...answers] = friendStories[story].scenes[index]
  return (
    <>
      <div className="story" aria-live="polite">
        <div className="cap">{caption}</div>
        <h2>{prompt}</h2>
      </div>
      <div className="options">
        {answers.map((text, i) => {
          const guessed = selected === i,
            truth = actual === i
          return (
            <button
              key={i}
              className={'answer ' + (guessed ? 'chosen ' : '') + (truth ? 'taken' : '')}
              disabled={selected !== undefined}
              onClick={() => choose(i)}
            >
              <span className="letter">{i ? 'B' : 'A'}</span>
              <span>{text}</span>
              <small>
                {truth ? (guessed ? 'HIT' : 'PICK') : guessed && actual !== undefined ? 'GUESS' : ''}
              </small>
            </button>
          )
        })}
      </div>
    </>
  )
}

function Pass({
  tape,
  highlight,
  replyScore,
}: {
  tape: FriendTape
  highlight?: Highlight
  replyScore?: number
}) {
  const [done, setDone] = useState(''),
    [manual, setManual] = useState('')
  const { title, opening } = friendStories[tape.story]
  const code = friendCode(tape.story, tape.picks)
  const url =
    location.protocol === 'file:'
      ? 'https://nightwire-fm.demirelo.chatgpt.site/'
      : location.origin + location.pathname
  const link = highlight ? url + '#make' : url + friendHash(tape)
  const intro = replyScore === undefined ? opening : 'I got ' + replyScore + '/6 on your tape. Your turn.'
  const quote = (text: string) => (text.startsWith('“') ? text : '“' + text + '”')
  const message = highlight
    ? 'I got ' +
      highlight.score +
      '/6 on Nightwire.\n' +
      highlight.prompt +
      '\n' +
      (highlight.guessed === highlight.picked
        ? 'I knew you’d pick ' + quote(highlight.picked)
        : 'I guessed ' + quote(highlight.guessed) + '\nYou picked ' + quote(highlight.picked))
    : intro + ' I left you a tape on Nightwire. Can you guess my six choices in 60 seconds?'
  const native = typeof navigator.share === 'function'
  async function copy(text: string, action: string) {
    setManual('')
    try {
      await navigator.clipboard.writeText(text)
      setDone(action)
      window.setTimeout(() => setDone(''), 2300)
    } catch {
      setManual(text)
    }
  }
  async function share() {
    if (native) {
      try {
        await navigator.share({ title: 'Nightwire', text: message, url: link })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    await copy(message + '\n' + link, 'message')
  }
  async function save() {
    try {
      const blob = await makeCard({ title, name: tape.name, code, highlight })
      const a = document.createElement('a')
      a.download = 'Nightwire-' + (highlight ? 'result' : code) + '.png'
      a.href = URL.createObjectURL(blob)
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      setDone('saved')
      window.setTimeout(() => setDone(''), 2300)
    } catch {
      setDone('error')
    }
  }
  return (
    <>
      <div className={highlight ? 'friendTools' : 'controls'}>
        <button className={highlight ? '' : 'go'} onClick={share}>
          {done === 'message' ? <Check /> : native ? <Share2 /> : <Copy />}
          {done === 'message' ? 'Copied' : (native ? 'Share ' : 'Copy ') + (highlight ? 'result' : 'invite')}
        </button>
        {!highlight && (
          <button className="aux" onClick={() => copy(link, 'link')}>
            {done === 'link' ? <Check /> : <Link2 />}
            {done === 'link' ? 'Copied' : 'Copy link'}
          </button>
        )}
        {highlight && (
          <button onClick={save}>
            <Download />
            {done === 'saved' ? 'Saved' : 'Save card'}
          </button>
        )}
      </div>
      {!highlight && (
        <div className="friendTools">
          <button onClick={() => copy(code, 'code')} aria-label="Copy tape code">
            {done === 'code' ? <Check /> : <Copy />}
            {done === 'code' ? 'Copied' : code}
          </button>
          <button onClick={save}>
            <Download />
            {done === 'saved' ? 'Saved' : 'Save card'}
          </button>
        </div>
      )}
      {manual && (
        <input
          className="manualCopy"
          aria-label="Copy this text"
          readOnly
          value={manual}
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      )}
      {done === 'error' && <div role="alert">Could not save the card. Try again.</div>}
    </>
  )
}

function Maker({ sound, reply }: { sound: Sound; reply?: { story: number; score: number } }) {
  const [story, setStory] = useState(reply?.story ?? -1)
  const [picks, setPicks] = useState<number[]>([])
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<number>()
  const episode = friendStories[story]
  const step = picks.length
  const finished = step === 6
  const code = finished ? friendCode(story, picks) : ''
  function choose(i: number) {
    if (!episode || finished || selected !== undefined) return
    sound().strike(i ? 3 : 0, story % 3)
    setSelected(i)
  }
  useKeys(choose)
  useEffect(() => {
    if (selected === undefined) return
    const timer = window.setTimeout(() => {
      setPicks((prev) => [...prev, selected])
      setSelected(undefined)
      if (step === 5) sound().cue('win')
    }, 300)
    return () => clearTimeout(timer)
  }, [selected, step, sound])

  function rewind() {
    sound().cue('click')
    if (step) setPicks((prev) => prev.slice(0, -1))
    else setStory(-1)
  }
  if (!episode)
    return (
      <>
        <div className="friendHeader">
          <h2>Who’s the tape for?</h2>
          <p>Make six choices. Give them 60 seconds to guess what you picked.</p>
        </div>
        <div className="genres">
          {friendStories.map((ep, i) => (
            <button
              key={ep.title}
              onClick={() => {
                sound().cue('tune')
                setStory(i)
              }}
            >
              <span className="miniTape">
                <Cassette theme={i} label={'VOL. 0' + (i + 1)} />
              </span>
              <span>
                {ep.audience}
                <small>{ep.title}</small>
              </span>
              <span className="grille" />
            </button>
          ))}
        </div>
      </>
    )
  if (!finished)
    return (
      <>
        <div className="glass reelView">
          {dial('Recording', episode.title)}
          <div className="reelRow">
            <div className="littleTape">
              <Cassette theme={story} running />
            </div>
            <div className="dots" aria-label={step + ' recorded choices'}>
              {episode.scenes.map((_, i) => (
                <i key={i} className={i < step ? 'yes' : i === step ? 'now' : ''} />
              ))}
            </div>
            <span className="points">{step + 1} / 6</span>
          </div>
        </div>
        <Scene story={story} index={step} selected={selected} choose={choose} caption="What would you do?" />
        <div className="friendTools">
          <button onClick={rewind} disabled={selected !== undefined}>
            <Undo2 />
            {step ? 'Undo' : 'Change tape'}
          </button>
          <span>Take your time</span>
        </div>
      </>
    )
  const clean = nickname(name)
  return (
    <>
      <div className="glass ready">
        {dial('Tape ready', episode.title)}
        <div className="tapeSleeve">
          <Cassette theme={story} label={code} />
        </div>
        <p className="opening">
          “{reply ? 'I got ' + reply.score + '/6 on your tape. Your turn.' : episode.opening}”
        </p>
      </div>
      <label className="nickname">
        Your nickname
        <input
          value={name}
          placeholder="Optional"
          maxLength={18}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setName(clean)}
        />
      </label>
      <p className="fine">Anyone with the link can see your nickname and play your tape.</p>
      <Pass key={clean} tape={{ story, picks, name: clean }} replyScore={reply?.score} />
      <div className="rewind">
        <button onClick={rewind}>
          <Undo2 />
          Edit choices
        </button>
      </div>
    </>
  )
}

function Player({
  tape,
  sound,
  onReply,
}: {
  tape: FriendTape
  sound: Sound
  onReply: (score: number) => void
}) {
  const { story, name, picks } = tape,
    episode = friendStories[story]
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [guesses, setGuesses] = useState<number[]>([])
  const [revealedAt, setRevealedAt] = useState<number | null>(null)
  const [detail, setDetail] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const remain = start === null ? duration : Math.max(0, duration - (now - start))
  const seconds = Math.ceil(remain / 1000)
  const revealing = revealedAt !== null && now - revealedAt < revealMs
  const index = guesses.length - (revealing ? 1 : 0)
  const finished = remain <= 0 || index >= 6
  const score = guesses.reduce((n, v, i) => n + Number(v === picks[i]), 0)
  const target = name || 'they'
  const previous = useRef(false)
  useEffect(() => {
    if (start === null || finished) return
    const id = window.setInterval(() => setNow(Date.now()), 80)
    return () => clearInterval(id)
  }, [start, finished])
  useEffect(() => {
    if (finished && !previous.current) sound().cue('win')
    previous.current = finished
  }, [finished, sound])

  function play() {
    sound().stop()
    sound().cue('tune')
    setPlaying(false)
    setDetail(null)
    setGuesses([])
    setRevealedAt(null)
    const at = Date.now()
    setNow(at)
    setStart(at)
  }
  function choose(n: number) {
    const at = Date.now()
    if (start === null || revealing || finished || at - start >= duration) return
    sound().strike(n === picks[index] ? 3 : 0, story % 3)
    setNow(at)
    setGuesses([...guesses, n])
    setRevealedAt(at)
  }
  useKeys(choose)
  function listen() {
    if (playing) {
      sound().stop()
      setPlaying(false)
      return
    }
    const notes = picks.map((n, i) => ([0, 2, 3][n + (guesses[i] ?? 0)] + (i % 2)) % 4)
    setPlaying(true)
    sound().mix(
      [0, 2, ...notes],
      (story % 3) + (score >= 4 ? 3 : 0),
      () => {},
      () => setPlaying(false),
    )
  }
  if (start === null)
    return (
      <>
        <div className="glass delivery">
          {dial('Side A', episode.title)}
          <div className="tapeSleeve">
            <Cassette theme={story} label={friendCode(story, picks)} running />
          </div>
          <div className="screen-caption">Six choices · 60 seconds</div>
        </div>
        <div className="mission">
          <h2>
            <bdi>{name || 'Someone'}</bdi> left you a tape.
          </h2>
          <p>Guess what {target} picked. Get four right to unlock your secret mix.</p>
        </div>
        <div className="controls">
          <button className="go" onClick={play}>
            <Play />
            Start the minute
          </button>
        </div>
      </>
    )
  if (finished) {
    if (!guesses.length)
      return (
        <>
          <div className="glass delivery">
            {dial('Time’s up', episode.title)}
            <div className="tapeSleeve">
              <Cassette theme={story} label="REWIND" />
            </div>
          </div>
          <div className="mission">
            <h2>You missed the minute.</h2>
            <p>The tape is still here. Try it again when you’re ready.</p>
          </div>
          <div className="controls">
            <button className="go" onClick={play}>
              <RotateCcw />
              Try again
            </button>
          </div>
        </>
      )
    const recentMiss = guesses.reduce((last, v, i) => (v !== picks[i] ? i : last), -1)
    const i = detail ?? (recentMiss >= 0 ? recentMiss : guesses.length - 1)
    const scene = episode.scenes[i]
    const highlight = { score, prompt: scene[0], picked: scene[1 + picks[i]], guessed: scene[1 + guesses[i]] }
    const label =
      guesses.length < 6 ? 'Time’s up' : score === 6 ? 'Perfect read' : score >= 4 ? 'In sync' : 'Tape over'
    return (
      <>
        <div className="glass verdict">
          {dial(label, episode.title)}
          <div className="resultRow">
            <div className="bigtime">
              {score}
              <small> / 6</small>
            </div>
            <button onClick={listen}>
              {playing ? <Pause /> : <Headphones />}
              {playing ? 'Stop' : score >= 4 ? 'Play secret mix' : 'Play duet'}
            </button>
          </div>
          <div className="trackList" role="group" aria-label="Choose a guess to review">
            {picks.map((p, j) => (
              <button
                key={j}
                className={j >= guesses.length ? '' : p === guesses[j] ? 'hit' : 'miss'}
                aria-label={
                  'Guess ' +
                  (j + 1) +
                  (j >= guesses.length ? ' skipped' : p === guesses[j] ? ' right' : ' wrong')
                }
                disabled={j >= guesses.length}
                aria-pressed={j === i}
                onClick={() => {
                  sound().cue('click')
                  setDetail(j)
                }}
              >
                {j + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="reviewPick" aria-live="polite">
          <h2>{highlight.prompt}</h2>
          <div className="comparison">
            <div>
              <small>I guessed</small>
              {highlight.guessed}
            </div>
            <div>
              <small>
                <bdi>{name || 'They'}</bdi> picked
              </small>
              {highlight.picked}
            </div>
          </div>
        </div>
        <Pass key={i} tape={tape} highlight={highlight} />
        <div className="controls">
          <button className="go" onClick={() => onReply(score)}>
            <CassetteTape />
            Make a reply
          </button>
          <button className="aux" onClick={play}>
            <RotateCcw />
            Play again
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      <div className="glass mini">
        {dial('Playing', episode.title)}
        <div className="runner">
          <div className="clock">{seconds >= 60 ? '01:00' : '00:' + String(seconds).padStart(2, '0')}</div>
          <div className="dots" aria-label={score + ' correct guesses'}>
            {picks.map((p, i) => (
              <i
                key={i}
                className={i < guesses.length ? (p === guesses[i] ? 'yes' : 'no') : i === index ? 'now' : ''}
              />
            ))}
          </div>
          <div className="points">{score} / 6</div>
        </div>
        <div className="timebar">
          <i style={{ width: (remain / duration) * 100 + '%' }} />
        </div>
      </div>
      <Scene
        story={story}
        index={index}
        choose={choose}
        selected={guesses[index]}
        actual={revealing ? picks[index] : undefined}
        caption={'Guess ' + (index + 1) + ' of 6'}
      />
      <div className="feedback" role="status">
        {!revealing
          ? 'What did ' + target + ' pick?'
          : guesses[index] === picks[index]
            ? 'You got it!'
            : (name || 'They') + ' picked ' + (picks[index] ? 'B' : 'A') + '.'}
      </div>
    </>
  )
}

export default function Friends({
  page,
  sound,
  exit,
  make,
}: {
  page: FriendPage
  sound: Sound
  exit: () => void
  make: () => void
}) {
  const [reply, setReply] = useState<{ story: number; score: number }>()
  const creating = page === 'make' || !!reply
  return (
    <>
      <section className="radio livebox friendbox" aria-label="Friend tapes">
        <span className="rivet a" />
        <span className="rivet b" />
        <span className="rivet c" />
        <span className="rivet d" />
        {page === 'make' || !!reply ? (
          <Maker sound={sound} reply={reply} />
        ) : (
          <Player
            tape={page}
            sound={sound}
            onReply={(score) => {
              sound().stop()
              sound().cue('tune')
              setReply({ story: page.story, score })
            }}
          />
        )}
      </section>
      <nav>
        <button onClick={exit}>
          <Radio />
          Back to radio
        </button>
        {!creating && (
          <button onClick={make}>
            <CassetteTape />
            Make a tape
          </button>
        )}
      </nav>
    </>
  )
}
