import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { createList, createTask, deleteTask } from '../db/tasks'
import { clearThisDevice } from './data'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('clearThisDevice', () => {
  it('removes tasks, lists and sync state from this device', async () => {
    const list = await createList('School', 'blue')
    const task = await createTask({ title: 'Bio quiz', listId: list.id })
    await createTask({ title: 'Call mom' })
    await deleteTask(task.id)
    await db.syncMeta.put({ key: 'userId', value: 'someone' })

    await clearThisDevice()

    expect(await db.tasks.count()).toBe(0)
    expect(await db.lists.count()).toBe(0)
    expect(await db.deletions.count()).toBe(0)
    // Forgets the account too, so signing in again sets the device up fresh.
    expect(await db.syncMeta.count()).toBe(0)
  })
})
