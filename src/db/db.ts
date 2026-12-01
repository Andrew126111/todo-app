import Dexie, { type EntityTable } from 'dexie'
import type { EnergyCheckin, FocusSession, List, Task, TaskEvent } from './types'

/**
 * Local database in the browser (IndexedDB). This is the app's working copy:
 * fast and available offline. Syncing with Supabase is added on top in a later stage.
 */
export const db = new Dexie('todo-app') as Dexie & {
  tasks: EntityTable<Task, 'id'>
  lists: EntityTable<List, 'id'>
  taskEvents: EntityTable<TaskEvent, 'id'>
  focusSessions: EntityTable<FocusSession, 'id'>
  energyCheckins: EntityTable<EnergyCheckin, 'id'>
}

// Only indexed fields are listed here; every other field is still stored.
db.version(1).stores({
  tasks: 'id, listId, status, dueDate, parentId, updatedAt, *tags',
  lists: 'id, order',
  taskEvents: 'id, taskId, type, at, [taskId+at]',
  focusSessions: 'id, taskId, startedAt',
  energyCheckins: 'id, at',
})
