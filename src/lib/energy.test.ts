import { describe, expect, it } from 'vitest'
import type { EnergyCheckin, Task } from '../db/types'
import { energyAt, energyProfile, planDay, suggestEffort } from './energy'
import type { Ranked } from './priority'

let n = 0
function task(extra: Partial<Task> = {}): Task {
  n++
  return {
    id: `t${n}`, title: `Task ${n}`, notes: '', listId: null, tags: [], priority: 3, dueDate: '2026-12-01', dueTime: null,
    recurrence: null, estimateMinutes: 30, effort: null, parentId: null, blockedBy: [], status: 'open',
    completedAt: null, deletedAt: null, order: n, createdAt: '', updatedAt: '', ...extra,
  }
}
const ranked = (tasks: Task[]): Ranked[] => tasks.map((task, i) => ({ task, score: 100 - i, factors: [] }))

describe('suggestEffort', () => {
  it('reads the title', () => {
    expect(suggestEffort('Write lab report', null, [])?.effort).toBe('hard')
    expect(suggestEffort('Call the dentist', null, [])?.effort).toBe('easy')
    expect(suggestEffort('Laundry', null, [])).toBeNull()
  })
  it('falls back to how you rated the list', () => {
    const tasks = [1, 2, 3].map(() => task({ listId: 'gym', effort: 'medium' }))
    expect(suggestEffort('Leg day', 'gym', tasks)?.effort).toBe('medium')
  })
})

describe('energyProfile', () => {
  it('knows nothing without input', () => {
    const p = energyProfile(null, [], [])
    expect(p.strong).toEqual([])
    expect(energyAt(p, 9)).toBeNull()
  })
  it('starts from your answer', () => {
    const p = energyProfile('morning', [], [])
    expect(energyAt(p, 9)).toBe('strong')
    expect(energyAt(p, 15)).toBe('weak')
  })
  it('learns from check-ins', () => {
    const at = (h: number) => new Date(2026, 10, 20, h).toISOString()
    const checkins: EnergyCheckin[] = [
      ...[1, 2, 3].map((i) => ({ id: `e${i}`, level: 5 as const, at: at(19) })),
      ...[4, 5, 6].map((i) => ({ id: `e${i}`, level: 2 as const, at: at(9) })),
    ]
    const p = energyProfile(null, checkins, [])
    expect(energyAt(p, 19)).toBe('strong')
    expect(energyAt(p, 9)).toBe('weak')
  })
})

describe('planDay', () => {
  const morning = energyProfile('morning', [], [])
  const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m)

  it('puts a hard task in a strong time, even if it ranks a little lower', () => {
    const easy = task({ title: 'Email', effort: 'easy' })
    const hard = task({ title: 'Essay', effort: 'hard', estimateMinutes: 60 })
    const plan = planDay(ranked([easy, hard]), morning, at(9), 22)
    expect(plan.items[0].task.title).toBe('Essay')
    expect(plan.items[0].note).toContain('strong')
    expect(plan.items[1].start).toBe(10 * 60)
  })

  it('keeps tasks with a set time at that time', () => {
    const meeting = task({ title: 'Call', dueTime: '10:00', estimateMinutes: 30 })
    const long = task({ title: 'Long', estimateMinutes: 90 })
    const short = task({ title: 'Short', estimateMinutes: 30 })
    const plan = planDay(ranked([long, short, meeting]), energyProfile(null, [], []), at(9), 22)
    const call = plan.items.find((i) => i.task.title === 'Call')!
    expect(call.start).toBe(600)
    expect(call.fixed).toBe(true)
    // The 90-minute task doesn't fit before 10:00, so the short one goes first.
    expect(plan.items[0].task.title).toBe('Short')
    expect(plan.items.find((i) => i.task.title === 'Long')!.start).toBe(630)
  })

  it('lists what does not fit before the day ends', () => {
    const plan = planDay(ranked([task({ estimateMinutes: 60 }), task({ estimateMinutes: 60 })]), morning, at(20, 30), 22)
    expect(plan.items).toHaveLength(1)
    expect(plan.overflow).toHaveLength(1)
  })
})
