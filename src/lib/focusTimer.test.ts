import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The timer and settings live in localStorage; give the test a simple in-memory one.
const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})

let timer: typeof import('./focusTimer')
let prefs: typeof import('./prefs')
let db: typeof import('../db/db').db

beforeAll(async () => {
  timer = await import('./focusTimer')
  prefs = await import('./prefs')
  db = (await import('../db/db')).db
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-02T10:00:00'))
  await db.delete()
  await db.open()
  timer.dismissFocus()
  store.delete('focusRound')
  prefs.setPrefs({ focusFeedback: false, breaks: true, breakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 2 })
})

afterEach(() => vi.useRealTimers())

const minutes = (m: number) => vi.setSystemTime(Date.now() + m * 60_000)

describe('breaks', () => {
  it('follows a finished session with a short break, then a long one after enough rounds', async () => {
    await timer.startFocus(null, 25)
    expect(timer.getFocus()?.round).toBe(1)
    minutes(25)
    await timer.endFocus()
    let focus = timer.getFocus()!
    expect(focus.stage).toBe('break')
    expect(focus.breakMinutes).toBe(5)
    expect(focus.longBreak).toBe(false)

    minutes(5)
    expect(timer.breakRemainingMs(focus)).toBeLessThanOrEqual(0)
    await timer.startNextRound(null)
    focus = timer.getFocus()!
    expect(focus.stage).toBe('running')
    expect(focus.round).toBe(2)
    expect(focus.plannedMinutes).toBe(25)

    minutes(25)
    await timer.endFocus()
    focus = timer.getFocus()!
    expect(focus.longBreak).toBe(true)
    expect(focus.breakMinutes).toBe(15)
  })

  it('skips the break for a session ended early, or when breaks are off', async () => {
    await timer.startFocus(null, 25)
    minutes(10)
    await timer.endFocus()
    expect(timer.getFocus()).toBeNull()

    prefs.setPrefs({ breaks: false })
    await timer.startFocus(null, 25)
    minutes(25)
    await timer.endFocus()
    expect(timer.getFocus()).toBeNull()
  })

  it('comes after the questions when those are on', async () => {
    prefs.setPrefs({ focusFeedback: true })
    await timer.startFocus(null, 25)
    minutes(25)
    await timer.endFocus()
    expect(timer.getFocus()?.stage).toBe('feedback')
    timer.skipFocusFeedback()
    expect(timer.getFocus()?.stage).toBe('break')
  })

  it('continues the round count for a session started soon after, and resets later', async () => {
    await timer.startFocus(null, 25)
    minutes(25)
    await timer.endFocus()
    timer.dismissFocus()
    minutes(10)
    await timer.startFocus(null, 25)
    expect(timer.getFocus()?.round).toBe(2)
    minutes(25)
    await timer.endFocus()
    timer.dismissFocus()
    minutes(120)
    await timer.startFocus(null, 25)
    expect(timer.getFocus()?.round).toBe(1)
  })
})
