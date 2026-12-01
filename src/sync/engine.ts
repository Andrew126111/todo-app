import { SYNCED_TABLES, type SyncedTable, db, markFromServer } from '../db/db'
import type { Row } from './mapping'
import type { Remote } from './remote'

/**
 * One full sync round:
 *   1. Upload removals, then every row changed on this device (`_pending`).
 *   2. Download everything changed on the server since the last download.
 * Conflicts: for lists and tasks the most recent edit (updatedAt) wins.
 * Safe to run any time and as often as you like.
 */
export async function syncOnce(remote: Remote): Promise<{ pushed: number; pulled: number }> {
  let pushed = await pushDeletions(remote)
  // Parents before children so references (task → list, subtask → task) already exist.
  for (const table of SYNCED_TABLES) pushed += await push(remote, table)
  let pulled = 0
  for (const table of SYNCED_TABLES) pulled += await pull(remote, table)
  return { pushed, pulled }
}

/**
 * Called when a (different) account signs in on this device: forget download progress
 * and upload everything here into that account.
 */
export async function prepareForAccount(userId: string) {
  const previous = await db.syncMeta.get('userId')
  if (previous?.value === userId) return
  await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.syncMeta, db.deletions], async (tx) => {
    markFromServer(tx)
    for (const table of SYNCED_TABLES) await db.table(table).toCollection().modify({ _pending: 1 })
    await db.syncMeta.clear()
    await db.deletions.clear()
    await db.syncMeta.put({ key: 'userId', value: userId })
  })
}

/** How many local changes are still waiting to upload. */
export async function pendingCount(): Promise<number> {
  let count = await db.deletions.count()
  for (const table of SYNCED_TABLES) count += await db.table(table).where('_pending').equals(1).count()
  return count
}

async function pushDeletions(remote: Remote): Promise<number> {
  const deletions = await db.deletions.toArray()
  if (!deletions.length) return 0
  const byTable = new Map<SyncedTable, string[]>()
  for (const d of deletions) byTable.set(d.table, [...(byTable.get(d.table) ?? []), d.rowId])
  for (const [table, ids] of byTable) await remote.delete(table, ids)
  await db.deletions.bulkDelete(deletions.map((d) => d.key!))
  return deletions.length
}

async function push(remote: Remote, table: SyncedTable): Promise<number> {
  let rows = (await db.table(table).where('_pending').equals(1).toArray()) as Row[]
  if (!rows.length) return 0
  if (table === 'tasks') rows = parentsFirst(rows)

  // History and energy check-ins never change once written.
  const insertOnly = table === 'taskEvents' || table === 'energyCheckins'
  await remote.upsert(table, rows, { insertOnly })

  // Clear the flag, unless the row was edited again while uploading.
  await db.transaction('rw', db.table(table), async (tx) => {
    markFromServer(tx)
    for (const row of rows) {
      const current = await db.table(table).get(row.id as string)
      if (current && sameRow(current, row)) await db.table(table).update(row.id as string, { _pending: 0 })
    }
  })
  return rows.length
}

async function pull(remote: Remote, table: SyncedTable): Promise<number> {
  const cursorKey = `pulled:${table}`
  const since = (await db.syncMeta.get(cursorKey))?.value ?? null
  const { rows, latest } = await remote.pull(table, since)

  await db.transaction('rw', db.table(table), db.syncMeta, async (tx) => {
    markFromServer(tx)
    for (const row of rows) {
      const local = (await db.table(table).get(row.id as string)) as Row | undefined
      if (local && !shouldAcceptRemote(table, local, row)) continue
      await db.table(table).put({ ...row, _pending: 0 })
    }
    if (latest && latest !== since) await db.syncMeta.put({ key: cursorKey, value: latest })
  })
  return rows.length
}

/** Whether a downloaded row should replace the local copy. */
export function shouldAcceptRemote(table: SyncedTable, local: Row, remote: Row): boolean {
  if (local._pending !== 1) return true
  // Changed here and not uploaded yet: keep ours unless the server's edit is newer.
  if (table === 'tasks' || table === 'lists') {
    return String(remote.updatedAt ?? '') > String(local.updatedAt ?? '')
  }
  return false
}

/** Tasks ordered so a parent is always uploaded before its subtasks. */
function parentsFirst(rows: Row[]): Row[] {
  return [...rows].sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId))
}

/** Same content, ignoring the pending flag and key order. */
function sameRow(a: Row, b: Row): boolean {
  const stable = (row: Row) =>
    JSON.stringify(
      Object.keys(row)
        .filter((k) => k !== '_pending')
        .sort()
        .map((k) => [k, row[k]]),
    )
  return stable(a) === stable(b)
}
