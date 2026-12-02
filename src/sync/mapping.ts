import type { SyncedTable } from '../db/db'

/** Local table name → server table name. */
export const REMOTE_TABLE: Record<SyncedTable, string> = {
  lists: 'lists',
  sections: 'sections',
  tasks: 'tasks',
  taskEvents: 'task_events',
  focusSessions: 'focus_sessions',
  energyCheckins: 'energy_checkins',
  templates: 'templates',
}

export type Row = Record<string, unknown>

const toSnake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())

/** Local row → server row: snake_case keys, without local-only fields. */
export function toRemote(row: Row): Row {
  const out: Row = {}
  for (const [key, value] of Object.entries(row)) {
    if (key.startsWith('_')) continue
    out[toSnake(key)] = value
  }
  return out
}

/** Server row → local row: camelCase keys, normalized timestamps and times. */
export function fromRemote(row: Row): Row {
  const out: Row = {}
  for (const [key, value] of Object.entries(row)) {
    if (key === 'user_id' || key === 'synced_at') continue
    const camel = toCamel(key)
    out[camel] = normalize(camel, value)
  }
  return out
}

function normalize(key: string, value: unknown): unknown {
  if (typeof value !== 'string') return value
  // Postgres returns "…+00:00"; the app compares ISO strings, so use the same "…Z" form everywhere.
  if (key === 'at' || key.endsWith('At')) {
    const time = Date.parse(value)
    return Number.isNaN(time) ? value : new Date(time).toISOString()
  }
  // Postgres "time" comes back as "18:00:00"; the app uses "18:00".
  if (key === 'dueTime') return value.slice(0, 5)
  return value
}
