import { describe, expect, it } from 'vitest'
import type { FocusSession, Task, TaskEvent } from '../db/types'
import { mondayOf, reviewDue, summarizeWeek, weekStats, weekToReview } from './weekly'

let n = 0
function task(extra: Partial<Task> = {}): Task {
  n++
  return {
    id: `t${n}`,
    title: `Task ${n}`,
    notes: '',
    listId: null,
    tags: [],
    priority: 3,
    dueDate: null,
    dueTime: null,
    recurrence: null,
    estimateMinutes: null,
    effort: null,
    parentId: null,
    blockedBy: [],
    status: 'open',
    completedAt: null,
    deletedAt: null,
    order: n,
    createdAt: new Date(2026, 10, 23, 9).toISOString(),
    updatedAt: new Date(2026, 10, 23, 9).toISOString(),
    ...extra,
  }
}
const at = (day: number, hour = 12) => new Date(2026, 10, day, hour).toISOString()
const doneOn = (day: number, dueDate: string | null = null) =>
  task({ status: 'done', completedAt: at(day), dueDate })

describe('weeks', () => {
  it('finds the Monday of a week', () => {
    expect(mondayOf('2026-11-29')).toBe('2026-11-23') // Sunday
    expect(mondayOf('2026-11-23')).toBe('2026-11-23')
  })
  it('reviews this week from Thursday, last week before that', () => {
    expect(weekToReview('2026-11-29')).toBe('2026-11-23') // Sunday
    expect(weekToReview('2026-12-01')).toBe('2026-11-23') // Tuesday
    expect(weekToReview('2026-12-03')).toBe('2026-11-30') // Thursday
  })
  it('is due on the review day, or early next week if missed', () => {
    expect(reviewDue('2026-11-29', 0, null)).toBe(true)
    expect(reviewDue('2026-11-29', 0, '2026-11-23')).toBe(false)
    expect(reviewDue('2026-11-30', 0, null)).toBe(true) // Monday, missed Sunday
    expect(reviewDue('2026-11-27', 0, null)).toBe(false) // Friday
  })
})

describe('weekStats', () => {
  it('counts the week only', () => {
    const tasks = [
      doneOn(24, '2026-11-25'), // on time, Tuesday
      doneOn(26, '2026-11-24'), // late, Thursday
      doneOn(26),
      doneOn(30), // next week
      task({ dueDate: '2026-11-27' }), // unfinished
    ]
    const events: TaskEvent[] = [{ id: 'e', taskId: 't1', type: 'postponed', at: at(25) }]
    const sessions: FocusSession[] = [
      { id: 's', taskId: null, plannedMinutes: 25, startedAt: at(25), endedAt: at(25, 13), activeSeconds: 1500, pauses: 0, outcome: 'completed' },
    ]
    const s = weekStats({ tasks, events, sessions }, '2026-11-23')
    expect(s).toMatchObject({ completed: 3, unfinished: 1, postponed: 1, focusMinutes: 25, sessions: 1, onTime: 1, late: 1 })
    expect(s.byDay).toEqual([0, 1, 0, 2, 0, 0, 0])
  })
})

describe('summarizeWeek', () => {
  const base = weekStats({ tasks: [], events: [], sessions: [] }, '2026-11-23')
  const ctx = { stuckTasks: [], staleCount: 0, inboxCount: 0 }

  it('is kind about a quiet week', () => {
    expect(summarizeWeek(base, base, ctx).wentWell[0]).toContain('quiet week')
  })

  it('writes what went well from real numbers', () => {
    const week = { ...base, completed: 5, byDay: [1, 0, 3, 1, 0, 0, 0] }
    const prev = { ...base, completed: 2 }
    const s = summarizeWeek(week, prev, ctx)
    expect(s.wentWell[0]).toBe('You finished 5 tasks, 3 more than last week.')
    expect(s.wentWell[1]).toBe('Your best day was Wednesday, with 3 done.')
  })

  it("doesn't name a best day when days tie", () => {
    const week = { ...base, completed: 4, byDay: [2, 0, 2, 0, 0, 0, 0] }
    expect(summarizeWeek(week, base, ctx).wentWell.join(' ')).not.toContain('best day')
  })

  it('suggests breaking down a task that keeps getting pushed back', () => {
    const stuck = task({ title: 'Clean garage' })
    const s = summarizeWeek(base, base, { ...ctx, stuckTasks: [{ task: stuck, postponed: 4, hasSteps: false }] })
    expect(s.stuck).toContain('“Clean garage” has been postponed 4 times.')
    expect(s.suggestions[0]).toMatchObject({ action: { kind: 'breakdown', taskId: stuck.id } })
  })

  it('keeps suggestions to three', () => {
    const week = { ...base, completed: 1, unfinished: 5 }
    const stuck = task()
    const s = summarizeWeek(week, base, {
      stuckTasks: [{ task: stuck, postponed: 3, hasSteps: false }],
      staleCount: 2,
      inboxCount: 9,
    })
    expect(s.suggestions).toHaveLength(3)
  })
})
