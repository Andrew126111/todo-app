import { describe, expect, it } from 'vitest'
import type { FocusSession, Task } from '../db/types'
import { doneByDay, focusByHour, heatmapWeeks, streak, weekSummary } from './wrapped'

const done = (date: string, extra: Partial<Task> = {}) =>
  ({ id: date + Math.random(), status: 'done', completedAt: `${date}T12:00:00`, deletedAt: null, ...extra }) as Task

describe('streak', () => {
  it('counts days in a row, and today counts once something is done', () => {
    const byDay = doneByDay([done('2026-12-01'), done('2026-12-02'), done('2026-12-03'), done('2026-11-20')])
    expect(streak(byDay, '2026-12-03')).toEqual({ current: 3, best: 3 })
    // Nothing yet today: yesterday's streak is still alive.
    expect(streak(byDay, '2026-12-04').current).toBe(3)
    expect(streak(byDay, '2026-12-05').current).toBe(0)
  })
  it('remembers the best run', () => {
    const byDay = doneByDay(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-05'].map((d) => done(d)))
    expect(streak(byDay, '2026-12-05')).toEqual({ current: 1, best: 4 })
  })
})

describe('weekSummary', () => {
  it('compares this week with last week', () => {
    // Dec 7, 2026 is a Monday.
    const tasks = [done('2026-12-07'), done('2026-12-08'), done('2026-12-08'), done('2026-12-01'), done('2026-11-20')]
    const sessions = [
      { startedAt: '2026-12-08T09:00:00', endedAt: 'x', activeSeconds: 1500 },
      { startedAt: '2026-12-02T09:00:00', endedAt: 'x', activeSeconds: 3000 },
    ] as FocusSession[]
    expect(weekSummary(tasks, sessions, '2026-12-09')).toEqual({
      done: 3,
      lastWeekDone: 1,
      focusMinutes: 25,
      lastWeekFocusMinutes: 50,
      bestDay: '2026-12-08',
    })
  })
})

describe('focusByHour and heatmapWeeks', () => {
  it('adds up focus by the hour it started', () => {
    const hours = focusByHour([
      { startedAt: '2026-12-08T21:10:00', endedAt: 'x', activeSeconds: 1500 },
      { startedAt: '2026-12-09T21:40:00', endedAt: 'x', activeSeconds: 600 },
      { startedAt: '2026-12-09T08:00:00', endedAt: null, activeSeconds: 600 },
    ] as FocusSession[])
    expect(hours[21]).toBe(35)
    expect(hours[8]).toBe(0)
  })
  it('lays out whole weeks ending with this one', () => {
    const weeks = heatmapWeeks('2026-12-09', 3)
    expect(weeks.length).toBe(3)
    expect(weeks[2][0]).toBe('2026-12-07')
    expect(weeks[0][0]).toBe('2026-11-23')
  })
})
