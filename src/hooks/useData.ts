import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import { db } from '../db/db'
import type { EnergyCheckin, FocusSession, List, Section, Task, Template } from '../db/types'

/**
 * Runs a database query and re-runs it whenever the data it read changes.
 * (A small replacement for dexie-react-hooks, which didn't re-render reliably here.)
 */
export function useLiveQuery<T>(query: () => Promise<T>, initial: T): { value: T; loaded: boolean } {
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

const activeSections = async () =>
  (await db.sections.toArray()).filter((s) => !s.deletedAt).sort((a, b) => a.order - b.order)

/** Sections of every list that aren't deleted, in order. */
export function useSections(): Section[] {
  return useLiveQuery(activeSections, [] as Section[]).value
}

/** Lists that aren't deleted, in sidebar order. */
export function useLists(): List[] {
  return useLiveQuery(activeLists, [] as List[]).value
}

const allSessions = () => db.focusSessions.orderBy('startedAt').toArray()
const allCheckins = () => db.energyCheckins.orderBy('at').toArray()
const activeTemplates = async () =>
  (await db.templates.toArray()).filter((t) => !t.deletedAt).sort((a, b) => a.name.localeCompare(b.name))
/** How many times each task has been postponed (moved to a later date). */
async function postponeCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  await db.taskEvents
    .where('type')
    .equals('postponed')
    .each((e) => counts.set(e.taskId, (counts.get(e.taskId) ?? 0) + 1))
  return counts
}

export function useFocusSessions(): FocusSession[] {
  return useLiveQuery(allSessions, [] as FocusSession[]).value
}

export function useEnergyCheckins(): EnergyCheckin[] {
  return useLiveQuery(allCheckins, [] as EnergyCheckin[]).value
}

export function useTemplates(): Template[] {
  return useLiveQuery(activeTemplates, [] as Template[]).value
}

export function usePostponeCounts(): Map<string, number> {
  return useLiveQuery(postponeCounts, new Map<string, number>()).value
}
