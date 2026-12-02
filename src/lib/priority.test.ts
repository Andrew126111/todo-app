import { describe, expect, it } from 'vitest'
import type { Task } from '../db/types'
import { explain, orderBetween, rankTasks, scoreTask } from './priority'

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
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...extra,
  }
}

const today = '2026-12-01'
const now = new Date(2026, 11, 1, 10, 0)
const ctx = (tasks: Task[], extra = {}) => ({ tasks, today, now, postponeCounts: new Map(), ...extra })

describe('scoreTask', () => {
  it('ranks overdue above due today, above undated', () => {
    const overdue = task({ dueDate: '2026-11-29' })
    const dueToday = task({ dueDate: today })
    const undated = task()
    const ranked = rankTasks([undated, dueToday, overdue], ctx([undated, dueToday, overdue]))
    expect(ranked.map((r) => r.task.id)).toEqual([overdue.id, dueToday.id, undated.id])
    expect(ranked[0].factors[0].label).toBe('Overdue by 2 days')
  })

  it('counts your priority and postponements', () => {
    const must = task({ dueDate: today, priority: 1 })
    const pushed = task({ dueDate: today })
    const r = scoreTask(pushed, ctx([must, pushed], { postponeCounts: new Map([[pushed.id, 3]]) }))
    expect(r.factors.map((f) => f.label)).toContain('Postponed 3 times')
    expect(scoreTask(must, ctx([must])).score).toBeGreaterThan(r.score)
  })

  it('notices a deadline later today', () => {
    const soon = task({ dueDate: today, dueTime: '11:00' })
    expect(scoreTask(soon, ctx([soon])).factors.some((f) => f.label.startsWith('Due at') && f.points === 15)).toBe(true)
  })

  it('pushes blocked tasks down and explains why', () => {
    const first = task({ title: 'Get the form' })
    const blocked = task({ dueDate: today, blockedBy: [first.id] })
    const r = scoreTask(blocked, ctx([first, blocked]))
    expect(r.score).toBeLessThan(0)
    expect(explain(r).down[0].label).toBe('Waiting on “Get the form”')
    // Once the blocker is done, it no longer counts.
    const done = { ...first, status: 'done' as const }
    expect(scoreTask(blocked, ctx([done, blocked])).score).toBeGreaterThan(0)
  })

  it('uses energy only when known', () => {
    const hard = task({ dueDate: today, effort: 'hard' })
    const base = scoreTask(hard, ctx([hard])).score
    expect(scoreTask(hard, ctx([hard], { energyNow: 'strong' })).score).toBe(base + 10)
    expect(scoreTask(hard, ctx([hard], { energyNow: 'weak' })).score).toBe(base - 6)
  })

  it('flags tasks too big for the time left today', () => {
    const big = task({ dueDate: today, estimateMinutes: 240 })
    const late = new Date(2026, 11, 1, 20, 0)
    const r = scoreTask(big, ctx([big], { now: late, dayEndHour: 22 }))
    expect(r.factors.some((f) => f.points === -8)).toBe(true)
  })
})

describe('orderBetween', () => {
  it('places a task between, before or after neighbours', () => {
    expect(orderBetween(10, 20)).toBe(15)
    expect(orderBetween(undefined, 20)).toBeLessThan(20)
    expect(orderBetween(10, undefined)).toBeGreaterThan(10)
  })
})
