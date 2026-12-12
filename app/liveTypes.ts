export type LiveRequest = {
  op: 'find' | 'create' | 'join' | 'poll' | 'pick' | 'leave' | 'again'
  token: string
  room?: string
  round?: number
  choice?: number
}

export type LiveState = {
  now: number
  room: string
  status: 'waiting' | 'paired' | 'gone'
  mode: 'invite' | 'random'
  start: number
  seed: number
  me: number[]
  them: number[]
  theirPick: boolean
  again: boolean
  otherAgain: boolean
  otherLeft: boolean
}

export const LIVE_RULES = {
  rounds: 6,
  countdownMs: 3_000,
  roundMs: 10_000,
  chooseMs: 7_000,
  rematchMs: 20_000,
} as const
