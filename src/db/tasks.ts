import { monotonicNow } from '../lib/clock'
import { newId } from '../lib/id'
import { db } from './db'
import type { List, Task, TaskEvent, TaskEventType } from './types'

/**
 * Every change to tasks goes through these functions, so the event history
 * (task_events) is always recorded in the same transaction as the change.
 */

export type NewTask = Pick<Task, 'title'> &
  Partial<Omit<Task, 'id' | 'status' | 'completedAt' | 'deletedAt' | 'createdAt' | 'updatedAt'>>

export type TaskChanges = Partial<
  Omit<Task, 'id' | 'status' | 'completedAt' | 'deletedAt' | 'createdAt' | 'updatedAt'>
>

const now = monotonicNow

function event(taskId: string, type: TaskEventType, at: string, data?: TaskEvent['data']): TaskEvent {
  return { id: newId(), taskId, type, at, ...(data && { data }) }
}

export async function createTask(input: NewTask): Promise<Task> {
  const title = input.title.trim()
  if (!title) throw new Error('Task title cannot be empty')
  const at = now()
  const task: Task = {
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
    order: Date.now(),
    ...input,
    id: newId(),
    title,
    status: 'open',
    completedAt: null,
    deletedAt: null,
    createdAt: at,
    updatedAt: at,
  }
  await db.transaction('rw', db.tasks, db.taskEvents, async () => {
    await db.tasks.add(task)
    await db.taskEvents.add(event(task.id, 'created', at, { dueDate: task.dueDate }))
  })
  return task
}

export async function updateTask(id: string, changes: TaskChanges): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    const at = now()

    // Ignore keys passed as undefined; use null to clear a field.
    changes = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ) as TaskChanges

    if (changes.title !== undefined) {
      changes = { ...changes, title: changes.title.trim() }
      if (!changes.title) throw new Error('Task title cannot be empty')
    }

    const changed = (Object.keys(changes) as (keyof TaskChanges)[]).filter(
      (key) => !sameValue(task[key], changes[key]),
    )
    if (changed.length === 0) return task

    const events: TaskEvent[] = []
    if (changed.includes('dueDate')) {
      const from = task.dueDate
      const to = changes.dueDate ?? null
      // Moving a dated task later (or removing its date) counts as postponing it.
      const postponed = from !== null && (to === null || to > from)
      events.push(event(id, postponed ? 'postponed' : 'rescheduled', at, { from, to }))
    }
    const otherFields = changed.filter((key) => key !== 'dueDate')
    if (otherFields.length > 0) events.push(event(id, 'edited', at, { fields: otherFields }))

    const updated: Task = { ...task, ...changes, updatedAt: at }
    await db.tasks.put(updated)
    await db.taskEvents.bulkAdd(events)
    return updated
  })
}

export function completeTask(id: string) {
  return setStatus(id, 'done', 'completed')
}

export function reopenTask(id: string) {
  return setStatus(id, 'open', 'reopened')
}

/** Soft delete: the task is hidden but kept, so it can be restored and its history stays intact. */
export function deleteTask(id: string) {
  return mutate(id, 'deleted', (task, at) => (task.deletedAt ? null : { ...task, deletedAt: at }))
}

export function restoreTask(id: string) {
  return mutate(id, 'restored', (task) => (task.deletedAt ? { ...task, deletedAt: null } : null))
}

export function getTaskEvents(taskId: string): Promise<TaskEvent[]> {
  return db.taskEvents.where('[taskId+at]').between([taskId, ''], [taskId, '￿']).toArray()
}

export async function createList(name: string, color: string): Promise<List> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('List name cannot be empty')
  const at = now()
  const list: List = {
    id: newId(),
    name: trimmed,
    color,
    order: Date.now(),
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }
  await db.lists.add(list)
  return list
}

function setStatus(id: string, status: Task['status'], type: TaskEventType) {
  return mutate(id, type, (task, at) =>
    task.status === status
      ? null
      : { ...task, status, completedAt: status === 'done' ? at : null },
  )
}

/** Applies a change and records one event. `apply` returns null when nothing should change. */
async function mutate(
  id: string,
  type: TaskEventType,
  apply: (task: Task, at: string) => Task | null,
): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    const at = now()
    const next = apply(task, at)
    if (!next) return task
    const updated = { ...next, updatedAt: at }
    await db.tasks.put(updated)
    await db.taskEvents.add(event(id, type, at))
    return updated
  })
}

async function getExisting(id: string): Promise<Task> {
  const task = await db.tasks.get(id)
  if (!task) throw new Error(`Task ${id} not found`)
  return task
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i])
  }
  return a === b
}
