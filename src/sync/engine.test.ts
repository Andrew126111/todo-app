import { beforeEach, describe, expect, it } from 'vitest'
import { type SyncedTable, db } from '../db/db'
import { completeTask, createList, createTask, undoComplete, updateTask } from '../db/tasks'
import { pendingCount, prepareForAccount, shouldAcceptRemote, syncOnce } from './engine'
import { type Row, fromRemote, toRemote } from './mapping'
import type { Remote } from './remote'

/** In-memory stand-in for Supabase. Stores rows in server (snake_case) form. */
class MemoryRemote implements Remote {
  tables = new Map<SyncedTable, Map<string, Row>>()
  private clock = 0

  private table(t: SyncedTable) {
    if (!this.tables.has(t)) this.tables.set(t, new Map())
    return this.tables.get(t)!
  }

  async upsert(t: SyncedTable, rows: Row[], options: { insertOnly?: boolean } = {}) {
    for (const row of rows) {
      const existing = this.table(t).get(row.id as string)
      if (existing && options.insertOnly) continue
      this.table(t).set(row.id as string, { ...toRemote(row), synced_at: this.tick() })
    }
  }

  async delete(t: SyncedTable, ids: string[]) {
    for (const id of ids) this.table(t).delete(id)
  }

  async pull(t: SyncedTable, since: string | null) {
    const rows = [...this.table(t).values()]
      .filter((r) => !since || (r.synced_at as string) > since)
      .sort((a, b) => (a.synced_at as string).localeCompare(b.synced_at as string))
    return { rows: rows.map(fromRemote), latest: (rows.at(-1)?.synced_at as string) ?? since }
  }

  /** Simulates another device editing a task on the server. */
  editTask(id: string, changes: Row) {
    const row = this.table('tasks').get(id)!
    this.table('tasks').set(id, { ...row, ...toRemote(changes), synced_at: this.tick() })
  }

  count(t: SyncedTable) {
    return this.table(t).size
  }

  private tick() {
    return `2026-12-01T00:00:00.${String(++this.clock).padStart(6, '0')}Z`
  }
}

/** Wipes this device, like opening the app on a new phone. */
async function newDevice() {
  db.close()
  await db.delete()
  await db.open()
}

let remote: MemoryRemote

beforeEach(async () => {
  await newDevice()
  remote = new MemoryRemote()
})

describe('syncOnce', () => {
  it('uploads local changes once, then has nothing left to upload', async () => {
    const list = await createList('School', 'blue')
    await createTask({ title: 'Essay', listId: list.id })
    expect(await pendingCount()).toBeGreaterThan(0)

    const first = await syncOnce(remote)
    expect(first.pushed).toBe(3) // list, task, "created" event
    expect(remote.count('tasks')).toBe(1)
    expect(await pendingCount()).toBe(0)

    const second = await syncOnce(remote)
    expect(second.pushed).toBe(0)
  })

  it('a second device downloads everything', async () => {
    const list = await createList('School', 'blue')
    await createTask({ title: 'Essay', listId: list.id, dueDate: '2026-12-04', dueTime: '18:00' })
    await syncOnce(remote)

    await newDevice()
    const { pulled } = await syncOnce(remote)

    expect(pulled).toBe(3)
    const task = (await db.tasks.toArray())[0]
    expect(task).toMatchObject({ title: 'Essay', listId: list.id, dueDate: '2026-12-04', dueTime: '18:00' })
    expect(await db.lists.count()).toBe(1)
    expect(await pendingCount()).toBe(0)
  })

  it('downloads edits made on another device', async () => {
    const task = await createTask({ title: 'Essay' })
    await syncOnce(remote)

    remote.editTask(task.id, { title: 'Essay draft 2', updatedAt: '2030-01-01T00:00:00.000Z' })
    await syncOnce(remote)

    expect((await db.tasks.get(task.id))?.title).toBe('Essay draft 2')
  })

  it('the most recent edit wins when both devices changed a task', async () => {
    const task = await createTask({ title: 'Original' })
    await syncOnce(remote)

    // Another device edited it earlier than our (not yet uploaded) edit.
    remote.editTask(task.id, { title: 'Older edit elsewhere', updatedAt: '2000-01-01T00:00:00.000Z' })
    await updateTask(task.id, { title: 'Newer edit here' })
    await syncOnce(remote)

    expect((await db.tasks.get(task.id))?.title).toBe('Newer edit here')
    expect(remote.tables.get('tasks')!.get(task.id)!.title).toBe('Newer edit here')
  })

  it('removes a discarded task from the server too', async () => {
    const task = await createTask({ title: 'Gym', dueDate: '2026-12-01', recurrence: { freq: 'day', interval: 1 } })
    const result = await completeTask(task.id, { today: '2026-12-01' })
    await syncOnce(remote)
    expect(remote.count('tasks')).toBe(2)

    await undoComplete(result)
    await syncOnce(remote)

    expect(remote.count('tasks')).toBe(1)
    expect(remote.tables.get('tasks')!.has(result.next!.id)).toBe(false)
  })

  it('signing in to a new account uploads everything already on this device', async () => {
    await createTask({ title: 'Before sign-in' })
    await prepareForAccount('user-1')
    await syncOnce(remote)
    expect(remote.count('tasks')).toBe(1)

    // Same account again: nothing to redo.
    await prepareForAccount('user-1')
    expect(await pendingCount()).toBe(0)
  })
})

describe('shouldAcceptRemote', () => {
  const local = (updatedAt: string, pending = 1): Row => ({ id: 'a', updatedAt, _pending: pending })

  it('always accepts when nothing is waiting to upload', () => {
    expect(shouldAcceptRemote('tasks', local('2030', 0), { id: 'a', updatedAt: '2000' })).toBe(true)
  })

  it('keeps a newer local edit and takes a newer remote one', () => {
    expect(shouldAcceptRemote('tasks', local('2026-12-02'), { id: 'a', updatedAt: '2026-12-01' })).toBe(false)
    expect(shouldAcceptRemote('tasks', local('2026-12-01'), { id: 'a', updatedAt: '2026-12-02' })).toBe(true)
  })

  it('keeps unsent focus sessions', () => {
    expect(shouldAcceptRemote('focusSessions', local(''), { id: 'a' })).toBe(false)
  })
})

describe('mapping', () => {
  it('converts keys and normalizes server formats', () => {
    expect(toRemote({ id: '1', dueDate: '2026-12-01', listId: null, _pending: 1 })).toEqual({
      id: '1',
      due_date: '2026-12-01',
      list_id: null,
    })
    expect(
      fromRemote({
        id: '1',
        user_id: 'u',
        synced_at: 'x',
        due_time: '18:00:00',
        updated_at: '2026-12-01T20:05:14.864+00:00',
        at: '2026-12-01T20:05:14+00:00',
      }),
    ).toEqual({ id: '1', dueTime: '18:00', updatedAt: '2026-12-01T20:05:14.864Z', at: '2026-12-01T20:05:14.000Z' })
  })
})
