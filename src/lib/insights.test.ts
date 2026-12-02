import { describe, expect, it } from 'vitest'
import type { FocusSession, Task } from '../db/types'
import { estimateAccuracy, overview, patterns, timeBucket, weeklyTrend } from './insights'

let n = 0
function task(extra: Partial<Task> = {}): Task {
  n++
  return {
    id: `t${n}`, title: `Task ${n}`, notes: '', listId: null, tags: [], priority: 3, dueDate: null, dueTime: null,
    recurrence: null, estimateMinutes: null, effort: null, parentId: null, blockedBy: [], status: 'open',
    completedAt: null, deletedAt: null, order: n,
    createdAt: new Date(2026, 10, 20, 9).toISOString(), updatedAt: new Date(2026, 10, 20, 9).toISOString(),
    ...extra,
  }
}
const done = (day: number, hour = 14, extra: Partial<Task> = {}) =>
  task({ status: 'done', completedAt: new Date(2026, 10, day, hour).toISOString(), ...extra })
const today = '2026-12-01'
const empty = { tasks: [], events: [], sessions: [], checkins: [], lists: [] }

describe('overview', () => {
  it('counts the range and on-time tasks', () => {
    const tasks = [done(28, 10, { dueDate: '2026-11-29' }), done(28, 10, { dueDate: '2026-11-27' }), task({ dueDate: '2026-11-30' })]
    const o = overview({ ...empty, tasks }, today, 7)
    expect(o).toMatchObject({ completed: 2, onTime: 1, late: 1, overdueNow: 1 })
  })
})

describe('weeklyTrend', () => {
  it('buckets completions by week', () => {
    const t = weeklyTrend([done(24), done(25), done(17)], today, 3)
    expect(t.map((w) => w.completed)).toEqual([1, 2, 0])
    expect(t[2].start).toBe('2026-11-30')
  })
})

describe('patterns', () => {
  it('stays hidden with too little data', () => {
    expect(patterns({ ...empty, tasks: [done(28), done(29)] }, today, new Map())).toEqual([])
  })

  it('finds your best day and time once there is enough', () => {
    // 6 on Wednesday Nov 25 mornings, 4 on Friday Nov 27 afternoons
    const tasks = [...Array.from({ length: 6 }, () => done(25, 9)), ...Array.from({ length: 4 }, () => done(27, 15))]
    const p = patterns({ ...empty, tasks }, today, new Map())
    expect(p.find((x) => x.id === 'days')?.text).toBe('You finish the most on Wednesdays: 60% of your tasks.')
    expect(p.find((x) => x.id === 'time')?.text).toContain('morning (60%)')
    expect(p.find((x) => x.id === 'days')?.confidence).toBe('early')
  })

  it('lists tasks that keep getting pushed back', () => {
    const stuck = task({ title: 'Taxes' })
    const p = patterns({ ...empty, tasks: [stuck] }, today, new Map([[stuck.id, 4]]))
    expect(p[0].tasks?.[0].title).toBe('Taxes')
  })

  it('puts 2 AM in the night bucket', () => {
    expect(timeBucket(2)).toBe(3)
    expect(timeBucket(23)).toBe(3)
    expect(timeBucket(9)).toBe(0)
  })
})

describe('estimateAccuracy', () => {
  it('compares estimates with focus time, per list', () => {
    const tasks = [1, 2, 3].map(() => done(25, 10, { estimateMinutes: 30, listId: 'school' }))
    const sessions: FocusSession[] = tasks.map((t, i) => ({
      id: `s${i}`, taskId: t.id, plannedMinutes: 25, startedAt: '2026-11-25T10:00:00.000Z', endedAt: '2026-11-25T11:00:00.000Z',
      activeSeconds: 42 * 60, pauses: 0, outcome: 'completed',
    }))
    const [p] = estimateAccuracy(tasks, sessions, [{ id: 'school', name: 'School' } as never])
    expect(p.text).toBe('School tasks took 40% longer than you estimated. Across 3 tasks and 3 focus sessions.')
  })
})
