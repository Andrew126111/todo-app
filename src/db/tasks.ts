import { monotonicNow } from '../lib/clock'
import { todayISO } from '../lib/dates'
import { newId } from '../lib/id'
import { db } from './db'
import { nextDueDate } from './recurrence'
import type { EnergyCheckin, List, Task, TaskEvent, TaskEventType } from './types'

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

export async function createTask(input: NewTask, eventData?: TaskEvent['data']): Promise<Task> {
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
    await db.taskEvents.add(event(task.id, 'created', at, { dueDate: task.dueDate, ...eventData }))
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

export interface CompleteResult {
  task: Task
  /** The next occurrence created for a recurring task, if any. */
  next: Task | null
}

/**
 * Marks a task done. For a recurring task, also creates the next occurrence
 * (with fresh copies of its subtasks), so each completion stays in the history.
 */
export async function completeTask(
  id: string,
  options: { today?: string } = {},
): Promise<CompleteResult> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const before = await getExisting(id)
    const task = await setStatus(id, 'done', 'completed')
    if (before.status === 'done' || !before.recurrence || before.parentId) {
      return { task, next: null }
    }

    const today = options.today ?? todayISO()
    const next = await createTask(
      {
        ...copyableFields(before),
        dueDate: nextDueDate(before.recurrence, before.dueDate ?? today, today),
      },
      { recurringFrom: id },
    )
    const subtasks = await db.tasks.where('parentId').equals(id).toArray()
    for (const sub of subtasks.filter((s) => !s.deletedAt)) {
      await createTask({ ...copyableFields(sub), parentId: next.id })
    }
    return { task, next }
  })
}

/**
 * Undoes a completion that just happened: reopens the task and removes the
 * next occurrence it created, as if neither happened.
 */
export async function undoComplete(result: CompleteResult): Promise<void> {
  await db.transaction('rw', db.tasks, db.taskEvents, db.deletions, async () => {
    await reopenTask(result.task.id)
    if (result.next) await discardTask(result.next.id)
  })
}

export function reopenTask(id: string) {
  return setStatus(id, 'open', 'reopened')
}

/**
 * Soft delete: the task (and its subtasks) are hidden but kept,
 * so they can be restored and their history stays intact.
 */
export async function deleteTask(id: string): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    if (task.deletedAt) return task
    const at = now()
    const children = await db.tasks.where('parentId').equals(id).toArray()
    for (const t of [task, ...children.filter((c) => !c.deletedAt)]) {
      await db.tasks.put({ ...t, deletedAt: at, updatedAt: at })
      await db.taskEvents.add(event(t.id, 'deleted', at))
    }
    return { ...task, deletedAt: at, updatedAt: at }
  })
}

/** Restores a deleted task along with the subtasks that were deleted with it. */
export async function restoreTask(id: string): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    if (!task.deletedAt) return task
    const at = now()
    const children = await db.tasks.where('parentId').equals(id).toArray()
    const deletedTogether = children.filter((c) => c.deletedAt === task.deletedAt)
    for (const t of [task, ...deletedTogether]) {
      await db.tasks.put({ ...t, deletedAt: null, updatedAt: at })
      await db.taskEvents.add(event(t.id, 'restored', at))
    }
    return { ...task, deletedAt: null, updatedAt: at }
  })
}

/** "Still want this?" → Keep. Resets the task's idle clock and records that it was reviewed. */
export async function markReviewed(id: string): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    const at = now()
    const updated = { ...task, updatedAt: at }
    await db.tasks.put(updated)
    await db.taskEvents.add(event(id, 'reviewed', at))
    return updated
  })
}

/** Adds steps to a task, in order, after any it already has. */
export async function addSubtasks(parentId: string, titles: string[]): Promise<Task[]> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const parent = await getExisting(parentId)
    const existing = await db.tasks.where('parentId').equals(parentId).toArray()
    const start = Math.max(Date.now(), ...existing.map((t) => t.order + 1))
    const created: Task[] = []
    for (const [i, title] of titles.map((t) => t.trim()).filter(Boolean).entries()) {
      created.push(await createTask({ title, parentId, listId: parent.listId, order: start + i }, { breakdown: true }))
    }
    return created
  })
}

/** Sets a task's position in your own order (after dragging). Not recorded as an edit. */
export async function setTaskOrder(id: string, order: number) {
  await db.tasks.update(id, { order, updatedAt: now() })
}

/** Moves several tasks to one date. Returns a function that puts them back. */
export async function moveTasks(ids: string[], dueDate: string | null): Promise<() => Promise<void>> {
  const before = await db.tasks.bulkGet(ids)
  for (const id of ids) await updateTask(id, { dueDate })
  return async () => {
    for (const t of before) if (t) await updateTask(t.id, { dueDate: t.dueDate })
  }
}

export async function addEnergyCheckin(level: EnergyCheckin['level']): Promise<EnergyCheckin> {
  const checkin: EnergyCheckin = { id: newId(), level, at: now() }
  await db.energyCheckins.add(checkin)
  return checkin
}

export function getTaskEvents(taskId: string): Promise<TaskEvent[]> {
  return db.taskEvents.where('[taskId+at]').between([taskId, ''], [taskId, '￿']).toArray()
}

// ---------- Lists ----------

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

export async function updateList(id: string, changes: Partial<Pick<List, 'name' | 'color'>>) {
  if (changes.name !== undefined) {
    changes = { ...changes, name: changes.name.trim() }
    if (!changes.name) throw new Error('List name cannot be empty')
  }
  await db.lists.update(id, { ...changes, updatedAt: now() })
}

/** Deletes a list. Its open tasks move to the Inbox rather than disappearing. */
export async function deleteList(id: string): Promise<void> {
  await db.transaction('rw', db.lists, db.sections, db.tasks, db.taskEvents, async () => {
    const tasks = await db.tasks.where('listId').equals(id).toArray()
    for (const t of tasks) await updateTask(t.id, { listId: null, sectionId: null })
    const at = now()
    await db.sections.where('listId').equals(id).modify({ deletedAt: at, updatedAt: at })
    await db.lists.update(id, { deletedAt: at, updatedAt: at })
  })
}

// ---------- helpers ----------

async function setStatus(id: string, status: Task['status'], type: TaskEventType): Promise<Task> {
  return db.transaction('rw', db.tasks, db.taskEvents, async () => {
    const task = await getExisting(id)
    if (task.status === status) return task
    const at = now()
    const updated: Task = {
      ...task,
      status,
      completedAt: status === 'done' ? at : null,
      updatedAt: at,
    }
    await db.tasks.put(updated)
    await db.taskEvents.add(event(id, type, at))
    return updated
  })
}

/** Permanently removes a task, its subtasks and their history. Only used by undo. */
async function discardTask(id: string) {
  const children = await db.tasks.where('parentId').equals(id).primaryKeys()
  const ids = [id, ...children]
  await db.taskEvents.where('taskId').anyOf(ids).delete()
  await db.tasks.bulkDelete(ids)
  // Remove it from the server too, if it was already uploaded (its events and subtasks go with it).
  await db.deletions.add({ table: 'tasks', rowId: id })
}

function copyableFields(t: Task): NewTask {
  return {
    title: t.title,
    notes: t.notes,
    listId: t.listId,
    tags: [...t.tags],
    priority: t.priority,
    dueTime: t.dueTime,
    recurrence: t.recurrence,
    estimateMinutes: t.estimateMinutes,
    effort: t.effort,
    order: t.order,
  }
}

async function getExisting(id: string): Promise<Task> {
  const task = await db.tasks.get(id)
  if (!task) throw new Error(`Task ${id} not found`)
  return task
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b)
  }
  return false
}
