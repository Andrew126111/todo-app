import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  completeTask,
  createTask,
  deleteTask,
  getTaskEvents,
  reopenTask,
  restoreTask,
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

    const done = await completeTask(task.id)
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
