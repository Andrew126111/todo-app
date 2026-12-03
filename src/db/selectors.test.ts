import { describe, expect, it } from 'vitest'
import { allByDate, allByList, allTags, doneToday, inboxTasks, listTasks, searchTasks, staleTasks, tasksByDate, todayTasks } from './selectors'
import type { List, Section, Task } from './types'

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

describe('searchTasks', () => {
  const base = {
    notes: '', listId: null, tags: [], priority: 3 as const, dueDate: null, dueTime: null, recurrence: null,
    estimateMinutes: null, effort: null, parentId: null, blockedBy: [], status: 'open' as const, completedAt: null,
    deletedAt: null, order: 0, createdAt: '', updatedAt: '',
  }
  const tasks = [
    { ...base, id: 'a', title: 'Study chem chapter 5', listId: 'school', dueDate: '2026-12-05' },
    { ...base, id: 'b', title: 'Buy milk', tags: ['errands'] },
    { ...base, id: 'c', title: 'Flashcards', parentId: 'a', dueDate: '2026-12-03' },
    { ...base, id: 'd', title: 'Chem lab report', status: 'done' as const, completedAt: '2026-12-01T10:00:00Z' },
    { ...base, id: 'e', title: 'Old chem notes', deletedAt: '2026-12-01T10:00:00Z' },
  ]
  const lists = [{ id: 'school', name: 'School' }]
  const ids = (q: string, includeDone = false) => searchTasks(tasks, lists, q, { includeDone }).map((t) => t.id)

  it('matches every word across title, notes, tags, list and parent', () => {
    expect(ids('chem')).toEqual(['c', 'a'])
    expect(ids('school study')).toEqual(['a'])
    expect(ids('#errands')).toEqual(['b'])
    expect(ids('errands milk')).toEqual(['b'])
    expect(ids('nothing here')).toEqual([])
    expect(ids('  ')).toEqual([])
  })
  it('leaves out done tasks unless asked, and never shows deleted ones', () => {
    expect(ids('chem', true)).toEqual(['c', 'a', 'd'])
  })
})

describe('allByDate', () => {
  it('groups open tasks by when they are due', () => {
    const groups = allByDate(
      [
        task({ title: 'late', dueDate: '2026-11-28' }),
        task({ title: 'now', dueDate: today }),
        task({ title: 'next', dueDate: '2026-12-02' }),
        task({ title: 'friday', dueDate: '2026-12-04' }),
        task({ title: 'final', dueDate: '2026-12-15' }),
        task({ title: 'someday' }),
        task({ title: 'finished', status: 'done' }),
        task({ title: 'step', parentId: 'x', dueDate: today }),
      ],
      today,
    )
    expect(groups.map((g) => [g.label, titles(g.tasks)])).toEqual([
      ['Overdue', ['late']],
      ['Today', ['now']],
      ['Tomorrow', ['next']],
      ['Next 7 days', ['friday']],
      ['Later', ['final']],
      ['No date', ['someday']],
    ])
  })
})

describe('allByList', () => {
  it('groups by list, then each section, with Inbox last', () => {
    const school = { id: 'school', name: 'School' } as List
    const home = { id: 'home', name: 'Home' } as List
    const bio = { id: 'bio', listId: 'school', name: 'Bio' } as Section
    const chem = { id: 'chem', listId: 'school', name: 'Chem' } as Section
    const groups = allByList(
      [
        task({ title: 'loose', listId: 'school' }),
        task({ title: 'cells', listId: 'school', sectionId: 'bio', dueDate: '2026-12-05' }),
        task({ title: 'quiz', listId: 'school', sectionId: 'bio', dueDate: '2026-12-02' }),
        task({ title: 'laundry', listId: 'home' }),
        task({ title: 'stray' }),
        task({ title: 'orphan', listId: 'gone' }),
      ],
      [school, home],
      [bio, chem],
    )
    expect(groups.map((g) => [g.parent ?? '', g.label, titles(g.tasks)])).toEqual([
      ['', 'School', ['loose']],
      ['School', 'Bio', ['quiz', 'cells']],
      ['', 'Home', ['laundry']],
      ['', 'Inbox', ['stray', 'orphan']],
    ])
  })
})
