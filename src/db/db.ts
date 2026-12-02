import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { EnergyCheckin, FocusSession, List, Section, Task, TaskEvent, Template } from './types'

/** A row removed for good on this device, waiting to be removed from the server too. */
export interface Deletion {
  key?: number
  table: SyncedTable
  rowId: string
}

/** Small key/value store for sync bookkeeping (e.g. when each table was last pulled). */
export interface SyncMeta {
  key: string
  value: string
}

export const SYNCED_TABLES = ['lists', 'sections', 'tasks', 'taskEvents', 'focusSessions', 'energyCheckins', 'templates'] as const
export type SyncedTable = (typeof SYNCED_TABLES)[number]

/**
 * Local database in the browser (IndexedDB). This is the app's working copy:
 * fast and available offline. src/sync/ uploads and downloads changes in the background.
 *
 * Synced rows carry a hidden `_pending` flag (1 = changed here, not uploaded yet).
 * It's set automatically on every write by the hooks below.
 */
export const db = new Dexie('todo-app') as Dexie & {
  tasks: EntityTable<Task, 'id'>
  lists: EntityTable<List, 'id'>
  sections: EntityTable<Section, 'id'>
  taskEvents: EntityTable<TaskEvent, 'id'>
  focusSessions: EntityTable<FocusSession, 'id'>
  energyCheckins: EntityTable<EnergyCheckin, 'id'>
  templates: EntityTable<Template, 'id'>
  deletions: EntityTable<Deletion, 'key'>
  syncMeta: EntityTable<SyncMeta, 'key'>
}

// Only indexed fields are listed here; every other field is still stored.
db.version(1).stores({
  tasks: 'id, listId, status, dueDate, parentId, updatedAt, *tags',
  lists: 'id, order',
  taskEvents: 'id, taskId, type, at, [taskId+at]',
  focusSessions: 'id, taskId, startedAt',
  energyCheckins: 'id, at',
})

db.version(2)
  .stores({
    tasks: 'id, listId, status, dueDate, parentId, updatedAt, *tags, _pending',
    lists: 'id, order, _pending',
    taskEvents: 'id, taskId, type, at, [taskId+at], _pending',
    focusSessions: 'id, taskId, startedAt, _pending',
    energyCheckins: 'id, at, _pending',
    deletions: '++key',
    syncMeta: 'key',
  })
  .upgrade(async (tx) => {
    // Everything created before syncing existed still needs its first upload.
    // (Tables that existed in version 2; later tables start empty.)
    for (const table of ['lists', 'tasks', 'taskEvents', 'focusSessions', 'energyCheckins']) {
      await tx.table(table).toCollection().modify({ _pending: 1 })
    }
  })

// Saved breakdown templates.
db.version(3).stores({ templates: 'id, _pending' })

// Sections inside lists.
db.version(4).stores({ sections: 'id, listId, _pending' })

/**
 * Marks a transaction as applying data that came from the server,
 * so the hooks don't flag those rows for upload again.
 */
export function markFromServer(tx: Transaction) {
  ;(tx as Transaction & { fromServer?: boolean }).fromServer = true
}

const fromServer = (tx: Transaction) => !!(tx as Transaction & { fromServer?: boolean }).fromServer

const changeListeners = new Set<() => void>()
/** Called after any local (non-server) change to synced data. Used to schedule a sync. */
export function onLocalChange(listener: () => void) {
  changeListeners.add(listener)
  return () => changeListeners.delete(listener)
}

for (const name of SYNCED_TABLES) {
  const table = db.table(name)
  table.hook('creating', function (_key, obj, tx) {
    if (fromServer(tx)) return
    obj._pending = 1
    tx.on('complete', () => changeListeners.forEach((l) => l()))
  })
  table.hook('updating', function (_mods, _key, _obj, tx) {
    if (fromServer(tx)) return
    tx.on('complete', () => changeListeners.forEach((l) => l()))
    return { _pending: 1 }
  })
}
