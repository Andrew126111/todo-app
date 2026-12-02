import { describe, expect, it } from 'vitest'
import type { Task } from '../db/types'
import { forecastFor, suggestLighten } from './week'

let n = 0
function task(extra: Partial<Task> = {}): Task {
  n++
  return {
    id: `t${n}`, title: `Task ${n}`, notes: '', listId: null, tags: [], priority: 3, dueDate: '2026-12-01', dueTime: null,
    recurrence: null, estimateMinutes: 60, effort: null, parentId: null, blockedBy: [], status: 'open',
    completedAt: null, deletedAt: null, order: n, createdAt: '', updatedAt: '', ...extra,
  }
}

describe('forecastFor', () => {
  it('grades a day by planned time', () => {
    expect(forecastFor([])).toBe('clear')
    expect(forecastFor([task()])).toBe('light')
    expect(forecastFor([task(), task(), task()])).toBe('busy')
    expect(forecastFor([task(), task(), task(), task(), task(), task()])).toBe('packed')
  })
  it('guesses time for tasks without an estimate', () => {
    expect(forecastFor([task({ estimateMinutes: null, effort: 'easy' })])).toBe('light')
  })
})

describe('suggestLighten', () => {
  it('moves the least important tasks to the lightest later day', () => {
    const day = [1, 2, 3, 4, 5, 6].map(() => task())
    const week = new Map([
      ['2026-12-01', day],
      ['2026-12-02', [task(), task()]],
      ['2026-12-03', []],
    ])
    const s = suggestLighten('2026-12-01', [...day].reverse(), week)!
    expect(s.to).toBe('2026-12-03')
    expect(s.tasks.map((t) => t.id)).toEqual([day[5].id])
    expect(s.minutes).toBe(60)
  })
  it('keeps musts, timed and repeating tasks in place', () => {
    const day = [
      task({ priority: 1, estimateMinutes: 200 }),
      task({ dueTime: '09:00', estimateMinutes: 100 }),
      task({ recurrence: { freq: 'day', interval: 1 } as Task['recurrence'], estimateMinutes: 100 }),
    ]
    const week = new Map([['2026-12-01', day], ['2026-12-02', []]])
    expect(suggestLighten('2026-12-01', day, week)).toBeNull()
  })
  it('does nothing for a day that is not packed or has no later day', () => {
    const busy = [task(), task()]
    expect(suggestLighten('2026-12-01', busy, new Map([['2026-12-01', busy], ['2026-12-02', []]]))).toBeNull()
    const packed = [1, 2, 3, 4, 5, 6].map(() => task())
    expect(suggestLighten('2026-12-01', packed, new Map([['2026-12-01', packed]]))).toBeNull()
  })
})
