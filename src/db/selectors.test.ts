import { describe, expect, it } from 'vitest'
import { allTags, doneToday, inboxTasks, listTasks, staleTasks, tasksByDate, todayTasks } from './selectors'
import type { Task } from './types'

let n = 0
function task(fields: Partial<Task>): Task {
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
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...fields,
  }
}

const today = '2026-12-01'
const titles = (tasks: Task[]) => tasks.map((t) => t.title)

describe('inboxTasks', () => {
  it('shows only open, undated, unlisted, top-level, non-deleted tasks', () => {
    const tasks = [
      task({ title: 'yes' }),
      task({ title: 'dated', dueDate: today }),
      task({ title: 'listed', listId: 'l1' }),
      task({ title: 'sub', parentId: 't1' }),
      task({ title: 'done', status: 'done' }),
      task({ title: 'deleted', deletedAt: '2026-12-01T00:00:00Z' }),
    ]
    expect(titles(inboxTasks(tasks))).toEqual(['yes'])
  })
})

describe('todayTasks', () => {
  it('splits overdue and today, sorted sensibly', () => {
    const tasks = [
      task({ title: 'today normal', dueDate: today }),
      task({ title: 'today urgent', dueDate: today, priority: 1 }),
      task({ title: 'today 9am', dueDate: today, dueTime: '09:00' }),
      task({ title: 'old', dueDate: '2026-11-20' }),
      task({ title: 'yesterday', dueDate: '2026-11-30', priority: 1 }),
      task({ title: 'tomorrow', dueDate: '2026-12-02' }),
    ]
    const result = todayTasks(tasks, today)
    expect(titles(result.overdue)).toEqual(['old', 'yesterday'])
    expect(titles(result.today)).toEqual(['today urgent', 'today 9am', 'today normal'])
  })
})

describe('doneToday', () => {
  it('includes tasks completed today in local time, newest first', () => {
    const at = (h: number) => new Date(2026, 11, 1, h).toISOString()
    const tasks = [
      task({ title: 'morning', status: 'done', completedAt: at(9) }),
      task({ title: 'afternoon', status: 'done', completedAt: at(15) }),
      task({ title: 'yesterday', status: 'done', completedAt: new Date(2026, 10, 30, 23).toISOString() }),
    ]
    expect(titles(doneToday(tasks, today))).toEqual(['afternoon', 'morning'])
  })
})

describe('tasksByDate and listTasks', () => {
  it('groups by date with empty groups for free days', () => {
    const tasks = [task({ title: 'a', dueDate: '2026-12-02' })]
    const groups = tasksByDate(tasks, ['2026-12-01', '2026-12-02'])
    expect(titles(groups.get('2026-12-01')!)).toEqual([])
    expect(titles(groups.get('2026-12-02')!)).toEqual(['a'])
  })

  it('orders list tasks by date, undated last', () => {
    const tasks = [
      task({ title: 'undated', listId: 'l' }),
      task({ title: 'later', listId: 'l', dueDate: '2026-12-09' }),
      task({ title: 'soon', listId: 'l', dueDate: '2026-12-02' }),
    ]
    expect(titles(listTasks(tasks, 'l'))).toEqual(['soon', 'later', 'undated'])
  })
})

describe('allTags', () => {
  it('lists unique tags from open tasks', () => {
    const tasks = [
      task({ tags: ['school', 'reading'] }),
      task({ tags: ['school'] }),
      task({ tags: ['old'], status: 'done' }),
    ]
    expect(allTags(tasks)).toEqual(['reading', 'school'])
  })
})

describe('staleTasks', () => {
  const now = new Date('2026-12-01T12:00:00Z')
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString()

  it('finds open tasks untouched for 14+ days, oldest first', () => {
    const tasks = [
      task({ title: 'fresh', updatedAt: daysAgo(3) }),
      task({ title: 'old', updatedAt: daysAgo(20) }),
      task({ title: 'older', updatedAt: daysAgo(40) }),
      task({ title: 'old but scheduled', updatedAt: daysAgo(30), dueDate: '2026-12-10' }),
      task({ title: 'old and long overdue', updatedAt: daysAgo(30), dueDate: '2026-11-01' }),
      task({ title: 'old and just overdue', updatedAt: daysAgo(30), dueDate: '2026-11-28' }),
      task({ title: 'old repeating', updatedAt: daysAgo(30), recurrence: { freq: 'week', interval: 1 } }),
      task({ title: 'old done', updatedAt: daysAgo(30), status: 'done' }),
      task({ title: 'old subtask', updatedAt: daysAgo(30), parentId: 'x' }),
    ]
    expect(titles(staleTasks(tasks, today, now))).toEqual(['older', 'old and long overdue', 'old'])
  })
})
