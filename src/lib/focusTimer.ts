import { useSyncExternalStore } from 'react'
import { discardSession, endSession, setSessionFeedback, startSession } from '../db/focus'
import type { FocusSession } from '../db/types'
import { getPrefs } from './prefs'

/**
 * The running focus session. Kept in localStorage so a reload or a closed tab
 * doesn't lose it. Only one session runs at a time.
 */
export interface ActiveFocus {
  sessionId: string
  taskId: string | null
  plannedMinutes: number
  startedAt: string
  /** When the current stretch of running began (ms), or null while paused. */
  runningSince: number | null
  /** Active time before the current stretch (ms). */
  elapsedMs: number
  pauses: number
  /** Full screen, or tucked away as a small pill while you look at something else. */
  expanded: boolean
  /**
   * 'feedback': the session ended and the 3 quick questions are showing.
   * 'break': a Pomodoro-style break after a finished session.
   */
  stage: 'running' | 'feedback' | 'break'
  outcome: FocusSession['outcome']
  /** Which round in a row this is (1, 2, 3…). Every few rounds the break is a long one. */
  round?: number
  breakMinutes?: number
  /** When the break began (ms). */
  breakStartedAt?: number
  longBreak?: boolean
}

const KEY = 'focus'
/** The last finished round and when it ended, so a session started soon after continues the count. */
const ROUND_KEY = 'focusRound'
/** A new session within this long of the last finished one counts as the next round. */
const ROUND_GAP_MS = 30 * 60_000
/** Ending within this long counts as a mis-tap: the session is removed, not recorded. */
const CANCEL_WINDOW_MS = 60_000
/** Sessions count as completed if they reach this share of the planned time. */
const COMPLETE_SHARE = 0.9

const listeners = new Set<() => void>()
let state: ActiveFocus | null = load()

function load(): ActiveFocus | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

function set(next: ActiveFocus | null) {
  state = next
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage unavailable: the session still works until the page closes.
  }
  listeners.forEach((l) => l())
}

export function useFocus(): ActiveFocus | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function getFocus() {
  return state
}

/** Active (unpaused) time so far, in ms. */
export function elapsedMs(focus: ActiveFocus, now = Date.now()): number {
  return focus.elapsedMs + (focus.runningSince ? Math.max(0, now - focus.runningSince) : 0)
}

/** The round a session started now would be (it continues the count if the last one ended recently). */
export function nextRoundNumber(now = Date.now()): number {
  try {
    const last = JSON.parse(localStorage.getItem(ROUND_KEY) ?? 'null') as { round: number; at: number } | null
    return last && now - last.at < ROUND_GAP_MS ? last.round + 1 : 1
  } catch {
    return 1
  }
}

function rememberRound(round: number) {
  try {
    localStorage.setItem(ROUND_KEY, JSON.stringify({ round, at: Date.now() }))
  } catch {
    // Not important enough to fail over.
  }
}

/** Whether the break after this round is a long one. */
export function isLongBreak(round: number, every: number): boolean {
  return every > 0 && round % every === 0
}

export async function startFocus(taskId: string | null, plannedMinutes: number, round = nextRoundNumber()) {
  if (state?.stage === 'running') await endFocus()
  const session = await startSession(taskId, plannedMinutes)
  set({
    round,
    sessionId: session.id,
    taskId,
    plannedMinutes,
    startedAt: session.startedAt,
    runningSince: Date.now(),
    elapsedMs: 0,
    pauses: 0,
    expanded: true,
    stage: 'running',
    outcome: null,
  })
}

export function pauseFocus() {
  if (!state || !state.runningSince) return
  set({ ...state, elapsedMs: elapsedMs(state), runningSince: null, pauses: state.pauses + 1 })
}

export function resumeFocus() {
  if (!state || state.runningSince) return
  set({ ...state, runningSince: Date.now() })
}

export function setFocusExpanded(expanded: boolean) {
  if (state) set({ ...state, expanded })
}

/** Adds time to the planned length (e.g. "+5 min" when time is up). */
export function extendFocus(minutes: number) {
  if (state) set({ ...state, plannedMinutes: state.plannedMinutes + minutes })
}

/**
 * Ends the session. It counts as completed if it ran (nearly) the planned time,
 * or the task was finished; otherwise it's recorded as ended early.
 */
export async function endFocus(options: { taskDone?: boolean } = {}) {
  if (!state || state.stage !== 'running') return
  const active = elapsedMs(state)
  const current = state
  if (active < CANCEL_WINDOW_MS && !options.taskDone) {
    set(null)
    await discardSession(current.sessionId)
    return
  }
  const outcome: FocusSession['outcome'] =
    options.taskDone || active >= current.plannedMinutes * 60_000 * COMPLETE_SHARE ? 'completed' : 'abandoned'
  await endSession(current.sessionId, {
    activeSeconds: Math.round(active / 1000),
    pauses: current.pauses,
    outcome,
  })
  if (outcome === 'completed') rememberRound(current.round ?? 1)
  const ended: ActiveFocus = { ...current, elapsedMs: active, runningSince: null, outcome, expanded: true }
  if (getPrefs().focusFeedback) set({ ...ended, stage: 'feedback' })
  else afterSession(ended)
}

/** After a session (and its questions): a break if it was finished and breaks are on. */
function afterSession(ended: ActiveFocus | null) {
  const prefs = getPrefs()
  if (!ended || !prefs.breaks || ended.outcome !== 'completed') return set(null)
  const longBreak = isLongBreak(ended.round ?? 1, prefs.longBreakEvery)
  set({
    ...ended,
    stage: 'break',
    longBreak,
    breakMinutes: longBreak ? prefs.longBreakMinutes : prefs.breakMinutes,
    breakStartedAt: Date.now(),
    expanded: true,
  })
}

export async function submitFocusFeedback(feedback: NonNullable<FocusSession['feedback']>) {
  const current = state
  afterSession(current)
  if (current && Object.keys(feedback).length) await setSessionFeedback(current.sessionId, feedback)
}

/** Skips the questions (a break still follows if it's on). */
export function skipFocusFeedback() {
  afterSession(state)
}

/** Break time left, in ms (negative once it's over). */
export function breakRemainingMs(focus: ActiveFocus, now = Date.now()): number {
  return (focus.breakMinutes ?? 0) * 60_000 - Math.max(0, now - (focus.breakStartedAt ?? now))
}

export function extendBreak(minutes: number) {
  if (state?.stage === 'break') set({ ...state, breakMinutes: (state.breakMinutes ?? 0) + minutes })
}

/** Ends the break and starts the next round: same length, same task if it's still open. */
export function startNextRound(taskId: string | null) {
  if (!state) return
  return startFocus(taskId, state.plannedMinutes, (state.round ?? 1) + 1)
}

export function dismissFocus() {
  set(null)
}

/** "Reset": throws away the running session (it isn't recorded) and goes back to ready. */
export async function cancelFocus() {
  const current = state
  if (!current || current.stage !== 'running') return set(null)
  set(null)
  await discardSession(current.sessionId)
}

/** Starts a break by hand (the Short break / Long break buttons), without a focus session before it. */
export function startBreak(long: boolean, plannedMinutes: number) {
  const prefs = getPrefs()
  set({
    sessionId: '',
    taskId: state?.taskId ?? null,
    plannedMinutes,
    startedAt: new Date().toISOString(),
    runningSince: null,
    elapsedMs: 0,
    pauses: 0,
    expanded: false,
    stage: 'break',
    outcome: 'completed',
    round: nextRoundNumber() - 1,
    longBreak: long,
    breakMinutes: long ? prefs.longBreakMinutes : prefs.breakMinutes,
    breakStartedAt: Date.now(),
  })
}

/** A soft two-note chime, made in the browser (no sound file to download). */
export function playChime() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const notes = [659.25, 880]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.22
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 1.3)
    })
    setTimeout(() => void ctx.close(), 2000)
  } catch {
    // No audio available: the screen still shows that time is up.
  }
}
