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
  /** 'feedback': the session ended and the 3 quick questions are showing. */
  stage: 'running' | 'feedback'
  outcome: FocusSession['outcome']
}

const KEY = 'focus'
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

export async function startFocus(taskId: string | null, plannedMinutes: number) {
  if (state?.stage === 'running') await endFocus()
  const session = await startSession(taskId, plannedMinutes)
  set({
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
  if (getPrefs().focusFeedback) {
    set({ ...current, elapsedMs: active, runningSince: null, stage: 'feedback', outcome, expanded: true })
  } else {
    set(null)
  }
}

export async function submitFocusFeedback(feedback: NonNullable<FocusSession['feedback']>) {
  const current = state
  set(null)
  if (current && Object.keys(feedback).length) await setSessionFeedback(current.sessionId, feedback)
}

export function dismissFocus() {
  set(null)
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
