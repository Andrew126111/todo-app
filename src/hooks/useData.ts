import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import { db } from '../db/db'
import type { List, Task } from '../db/types'

/**
 * Runs a database query and re-runs it whenever the data it read changes.
 * (A small replacement for dexie-react-hooks, which didn't re-render reliably here.)
 */
function useLiveQuery<T>(query: () => Promise<T>, initial: T): { value: T; loaded: boolean } {
  const [state, setState] = useState({ value: initial, loaded: false })

  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: (value) => setState({ value, loaded: true }),
      error: (err) => console.error('Database query failed', err),
    })
    return () => subscription.unsubscribe()
    // The query functions below are static; run once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return state
}

const allTasks = () => db.tasks.toArray()
const activeLists = async () => (await db.lists.orderBy('order').toArray()).filter((l) => !l.deletedAt)

/**
 * Every task (including done and deleted), live-updating on any change.
 * Views filter this with the functions in db/selectors.ts.
 * Loading everything is fine at personal scale (thousands of tasks).
 */
export function useTasks(): { tasks: Task[]; loaded: boolean } {
  const { value, loaded } = useLiveQuery(allTasks, [] as Task[])
  return { tasks: value, loaded }
}

/** Lists that aren't deleted, in sidebar order. */
export function useLists(): List[] {
  return useLiveQuery(activeLists, [] as List[]).value
}
