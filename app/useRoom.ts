'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { LIVE_RULES as rules, type LiveRequest, type LiveState } from './liveTypes'

type Actions = {
  begin: (op: 'find' | 'join' | 'create', room?: string) => void
  leave: () => void
  pick: (round: number, choice: number) => void
  again: () => void
}
type Snapshot = {
  state: LiveState | null
  now: number
  mode: 'idle' | 'connecting' | 'waiting' | 'paired' | 'lost'
  error: string
  slow: boolean
  pending: number
}
type Command = Omit<LiveRequest, 'token'>
const initial: Snapshot = { state: null, now: 0, mode: 'idle', error: '', slow: false, pending: -1 }
const key = 'nw.live.v1'
const duration = rules.roundMs * rules.rounds
const headers = { 'Content-Type': 'application/json' }

function store(token?: string) {
  try {
    if (token) sessionStorage.setItem(key, token)
    else sessionStorage.removeItem(key)
  } catch {
    /* A tab can still play without storage. */
  }
}

function newToken() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}

function release(token: string) {
  void fetch('/api/live', {
    method: 'POST',
    headers,
    keepalive: true,
    body: JSON.stringify({ token, op: 'leave' }),
  }).catch(() => {})
}

// One connection owns its timers, request ordering and clock measurements.
// A discarded connection can never write to a later game's UI.
function connect(token: string, first: Command, render: (value: Snapshot) => void) {
  let active = true
  let data: Snapshot = { ...initial, mode: 'connecting', now: Date.now() }
  let seq = 0,
    accepted = 0,
    offset = 0,
    best = Infinity
  let lastContact = Date.now(),
    nextPoll = Infinity,
    polling = false
  let pendingRound = -1,
    voting = false
  const requests = new Set<AbortController>()
  const clock = () => Date.now() + offset
  function update(patch: Partial<Snapshot>) {
    if (!active) return
    data = { ...data, now: clock(), ...patch }
    render(data)
  }
  function close(leave = false) {
    if (!active) return
    active = false
    clearInterval(tick)
    for (const request of requests) request.abort()
    if (leave) release(token)
  }
  function lost(error: string) {
    store()
    update({ state: null, mode: 'lost', error, slow: false, pending: -1 })
    close()
  }

  function accept(state: LiveState, sent: number, id: number) {
    const received = Date.now()
    lastContact = received
    if (data.state && (state.now < data.state.now || (state.now === data.state.now && id < accepted))) return
    if (state.status === 'gone') {
      lost('This room has closed. Start a new connection.')
      return
    }
    accepted = id
    // Prefer low-latency samples. Never let a single slow response move
    // the countdown by half a round.
    const rtt = received - sent
    const sample = state.now - (sent + received) / 2
    if (rtt <= best || (Math.abs(sample - offset) > 2000 && rtt < 800)) {
      offset = sample
      best = rtt
    } else if (rtt < best * 2 + 80) offset = offset * 0.85 + sample * 0.15
    const elapsed = clock() - state.start
    const paired = state.status === 'paired'
    if (
      state.start !== data.state?.start ||
      state.me[pendingRound] >= 0 ||
      Math.floor(elapsed / rules.roundMs) !== pendingRound
    )
      pendingRound = -1
    if (!data.state) store(token)
    update({
      state,
      mode: state.status,
      slow: false,
      error: '',
      pending: pendingRound < 0 ? -1 : data.pending,
    })
    // Request the reveal just after the server unlocks the hidden answer.
    let delay = (paired ? 850 : 1600) - Math.min(rtt, 400)
    if (paired && elapsed >= 0 && elapsed < duration) {
      const reveal = Math.floor(elapsed / rules.roundMs) * rules.roundMs + rules.chooseMs
      if (state.now - state.start < reveal) delay = Math.min(delay, Math.max(70, reveal - elapsed + 30))
    }
    nextPoll = received + delay
    if (paired && state.now >= state.start + duration + rules.rematchMs) {
      nextPoll = Infinity
      update({ now: Math.max(clock(), state.now) })
      store()
      clearInterval(tick)
    }
  }

  async function send(command: Command) {
    if (!active) return
    const opening = command.op === 'create' || command.op === 'join' || command.op === 'find'
    const sync = opening || command.op === 'poll'
    if (sync) polling = true
    const id = ++seq
    const controller = new AbortController()
    requests.add(controller)
    const timeout = setTimeout(() => controller.abort(), 4800)
    const sent = Date.now()
    try {
      const response = await fetch('/api/live', {
        method: 'POST',
        headers,
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ ...command, token }),
      })
      const result = (await response.json()) as LiveState | { error: string }
      if (!active) return
      if (response.ok && 'now' in result && typeof result.now === 'number' && Array.isArray(result.me)) {
        accept(result, sent, id)
      } else if (response.status >= 400 && response.status < 500) {
        const message = 'error' in result ? result.error : 'This room is unavailable.'
        if (sync) lost(message)
        else {
          update({ error: message })
          nextPoll = 0
        }
      } else throw new Error('Unavailable')
    } catch {
      if (!active) return
      update({ slow: true })
      nextPoll = Date.now() + 500
    } finally {
      clearTimeout(timeout)
      requests.delete(controller)
      if (sync) polling = false
      if (command.op === 'pick' && pendingRound === command.round) {
        pendingRound = -1
        update({ pending: -1 })
      }
      if (command.op === 'again') voting = false
    }
  }

  function pulse() {
    if (!active) return
    const silence = Date.now() - lastContact
    if (silence > 15_000 && !data.state) {
      lost('Could not reach the station. Try again.')
      return
    }
    if (data.mode === 'paired' || (silence > 3600 && !data.slow))
      update({ slow: data.slow || silence > 3600 })
    if (!polling && Date.now() >= nextPoll) void send(data.state ? { op: 'poll' } : first)
  }
  function wake() {
    if (active && !document.hidden) {
      nextPoll = 0
      pulse()
    }
  }
  update({})
  const tick = setInterval(pulse, 100)
  void send(first)
  return {
    close,
    wake,
    pick(round: number, choice: number) {
      const s = data.state
      if (!active || !s || s.status !== 'paired' || s.otherLeft || s.me[round] !== -1 || pendingRound >= 0)
        return
      const elapsed = clock() - s.start - round * rules.roundMs
      if (elapsed < 0 || elapsed >= rules.chooseMs || (choice !== 0 && choice !== 1)) return
      pendingRound = round
      update({ pending: choice, error: '' })
      void send({ op: 'pick', round, choice })
    },
    again() {
      const s = data.state
      if (!active || !s || s.status !== 'paired' || s.again || s.otherLeft || voting) return
      const elapsed = clock() - s.start - duration
      if (elapsed < 0 || elapsed >= rules.rematchMs) return
      voting = true
      void send({ op: 'again' })
    },
  }
}

export function useRoom(): Snapshot & Actions {
  const [snapshot, setSnapshot] = useState<Snapshot>(initial)
  const ref = useRef<ReturnType<typeof connect> | null>(null)
  const actions = useMemo<Actions>(
    () => ({
      begin(op, room) {
        ref.current?.close(true)
        store()
        ref.current = connect(newToken(), { op, room }, setSnapshot)
      },
      leave() {
        ref.current?.close(true)
        ref.current = null
        store()
        setSnapshot(initial)
      },
      pick(round, choice) {
        ref.current?.pick(round, choice)
      },
      again() {
        ref.current?.again()
      },
    }),
    [],
  )
  useEffect(() => {
    let previous: string | null = null
    try {
      previous = sessionStorage.getItem(key)
    } catch {}
    if (previous && !location.hash && !ref.current)
      ref.current = connect(previous, { op: 'poll' }, setSnapshot)
    const wake = () => ref.current?.wake()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      ref.current?.close()
      ref.current = null
    }
  }, [])
  return { ...snapshot, ...actions }
}
