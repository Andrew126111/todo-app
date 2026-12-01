import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  completeTask,
  createTask,
  createList,
  deleteList,
  deleteTask,
  getTaskEvents,
  markReviewed,
  moveTasks,
  reopenTask,
  restoreTask,
  undoComplete,
  updateTask,
} from './tasks'

const eventTypes = async (taskId: string) => (await getTaskEvents(taskId)).map((e) => e.type)

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('createTask', () => {
  it('saves the task with defaults and records a created event', async () => {
    const task = await createTask({ title: '  Call mom  ' })

    expect(task).toMatchObject({
      title: 'Call mom',
      listId: null,
      priority: 3,
      status: 'open',
      tags: [],
      completedAt: null,
      deletedAt: null,
    })
    expect(await db.tasks.get(task.id)).toEqual(task)
    expect(await eventTypes(task.id)).toEqual(['created'])
  })

  it('rejects an empty title', async () => {
    await expect(createTask({ title: '   ' })).rejects.toThrow()
    expect(await db.tasks.count()).toBe(0)
  })
})

describe('updateTask', () => {
  it('records postponed when the due date moves later', async () => {
    const task = await createTask({ title: 'Essay', dueDate: '2026-12-01' })
    await updateTask(task.id, { dueDate: '2026-12-03' })

    const events = await getTaskEvents(task.id)
    expect(events.map((e) => e.type)).toEqual(['created', 'postponed'])
    expect(events[1].data).toEqual({ from: '2026-12-01', to: '2026-12-03' })
  })

  it('records postponed when a due date is removed', async () => {
    const task = await createTask({ title: 'Essay', dueDate: '2026-12-01' })
    await updateTask(task.id, { dueDate: null })
    expect(await eventTypes(task.id)).toEqual(['created', 'postponed'])
  })

  it('records rescheduled when the due date moves earlier or is first set', async () => {
    const task = await createTask({ title: 'Essay', dueDate: '2026-12-05' })
    await updateTask(task.id, { dueDate: '2026-12-02' })

    const undated = await createTask({ title: 'Read' })
    await updateTask(undated.id, { dueDate: '2026-12-02' })

    expect(await eventTypes(task.id)).toEqual(['created', 'rescheduled'])
    expect(await eventTypes(undated.id)).toEqual(['created', 'rescheduled'])
  })

  it('records which other fields were edited', async () => {
    const task = await createTask({ title: 'Gym' })
    const updated = await updateTask(task.id, { title: 'Gym, legs', priority: 1, tags: ['health'] })

    expect(updated).toMatchObject({ title: 'Gym, legs', priority: 1, tags: ['health'] })
    const events = await getTaskEvents(task.id)
    expect(events[1]).toMatchObject({
      type: 'edited',
      data: { fields: ['title', 'priority', 'tags'] },
    })
  })

  it('records nothing when nothing actually changed', async () => {
    const task = await createTask({ title: 'Gym', tags: ['health'] })
    await updateTask(task.id, { title: 'Gym', tags: ['health'], dueDate: undefined })
    expect(await eventTypes(task.id)).toEqual(['created'])
  })
})

describe('status changes', () => {
  it('completes and reopens a task', async () => {
    const task = await createTask({ title: 'Laundry' })

    const { task: done } = await completeTask(task.id)
    expect(done.status).toBe('done')
    expect(done.completedAt).not.toBeNull()

    const reopened = await reopenTask(task.id)
    expect(reopened.status).toBe('open')
    expect(reopened.completedAt).toBeNull()

    expect(await eventTypes(task.id)).toEqual(['created', 'completed', 'reopened'])
  })

  it('does not record a duplicate completion', async () => {
    const task = await createTask({ title: 'Laundry' })
    await completeTask(task.id)
    await completeTask(task.id)
    expect(await eventTypes(task.id)).toEqual(['created', 'completed'])
  })

  it('soft-deletes and restores, keeping history', async () => {
    const task = await createTask({ title: 'Old idea' })

    const deleted = await deleteTask(task.id)
    expect(deleted.deletedAt).not.toBeNull()
    expect(await db.tasks.get(task.id)).toBeDefined()

    const restored = await restoreTask(task.id)
    expect(restored.deletedAt).toBeNull()
    expect(await eventTypes(task.id)).toEqual(['created', 'deleted', 'restored'])
  })

  it('throws for a task that does not exist', async () => {
    await expect(completeTask('missing')).rejects.toThrow('not found')
  })
})

describe('recurring tasks', () => {
  const weekly = { freq: 'week' as const, interval: 1 }

  it('creates the next occurrence with fresh subtasks', async () => {
    const task = await createTask({ title: 'Weekly review', dueDate: '2026-12-01', recurrence: weekly })
    await createTask({ title: 'Check calendar', parentId: task.id })

    const { next } = await completeTask(task.id, { today: '2026-12-01' })

    expect(next).toMatchObject({ title: 'Weekly review', dueDate: '2026-12-08', status: 'open' })
    const nextSubs = await db.tasks.where('parentId').equals(next!.id).toArray()
    expect(nextSubs.map((s) => [s.title, s.status])).toEqual([['Check calendar', 'open']])
    const created = (await getTaskEvents(next!.id))[0]
    expect(created.data).toMatchObject({ recurringFrom: task.id })
  })

  it('undo reopens the task and removes the next occurrence entirely', async () => {
    const task = await createTask({ title: 'Gym', dueDate: '2026-12-01', recurrence: weekly })
    await createTask({ title: 'Stretch', parentId: task.id })
    const result = await completeTask(task.id, { today: '2026-12-01' })

    await undoComplete(result)

    expect((await db.tasks.get(task.id))?.status).toBe('open')
    expect(await db.tasks.get(result.next!.id)).toBeUndefined()
    // Only the original task and its one subtask remain.
    expect(await db.tasks.count()).toBe(2)
    expect(await db.taskEvents.where('taskId').equals(result.next!.id).count()).toBe(0)
  })

  it('does not repeat subtasks on their own', async () => {
    const parent = await createTask({ title: 'Parent' })
    const sub = await createTask({ title: 'Sub', parentId: parent.id, recurrence: weekly })
    expect((await completeTask(sub.id)).next).toBeNull()
  })
})

describe('subtasks and lists', () => {
  it('deleting a task deletes its subtasks, and restoring brings them back', async () => {
    const parent = await createTask({ title: 'Move apartments' })
    const a = await createTask({ title: 'Pack', parentId: parent.id })
    const b = await createTask({ title: 'Book truck', parentId: parent.id })
    await deleteTask(b.id) // deleted separately, earlier

    await deleteTask(parent.id)
    expect((await db.tasks.get(a.id))?.deletedAt).not.toBeNull()

    await restoreTask(parent.id)
    expect((await db.tasks.get(a.id))?.deletedAt).toBeNull()
    // b was deleted on its own before, so it stays deleted.
    expect((await db.tasks.get(b.id))?.deletedAt).not.toBeNull()
  })

  it('deleting a list moves its tasks to the Inbox', async () => {
    const list = await createList('School', 'blue')
    const task = await createTask({ title: 'Essay', listId: list.id })

    await deleteList(list.id)

    expect((await db.lists.get(list.id))?.deletedAt).not.toBeNull()
    expect((await db.tasks.get(task.id))?.listId).toBeNull()
    expect(await eventTypes(task.id)).toEqual(['created', 'edited'])
  })
})

describe('daily loop helpers', () => {
  it('markReviewed bumps updatedAt and records a reviewed event', async () => {
    const task = await createTask({ title: 'Learn guitar' })
    const reviewed = await markReviewed(task.id)
    expect(reviewed.updatedAt > task.updatedAt).toBe(true)
    expect(await eventTypes(task.id)).toEqual(['created', 'reviewed'])
  })

  it('moveTasks moves several tasks and can put them back', async () => {
    const a = await createTask({ title: 'A', dueDate: '2026-11-29' })
    const b = await createTask({ title: 'B', dueDate: '2026-11-30' })
    const undo = await moveTasks([a.id, b.id], '2026-12-02')
    expect((await db.tasks.get(a.id))?.dueDate).toBe('2026-12-02')
    await undo()
    expect((await db.tasks.get(a.id))?.dueDate).toBe('2026-11-29')
    expect((await db.tasks.get(b.id))?.dueDate).toBe('2026-11-30')
  })
})
