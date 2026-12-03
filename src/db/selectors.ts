import { fromISODate, toISODate } from '../lib/dates'
import type { List, Section, Task } from './types'

/**
 * Pure functions that pick which tasks each view shows.
 * They take the full task array, so they're easy to test and reuse.
 */

const visible = (t: Task) => !t.deletedAt
const topLevel = (t: Task) => !t.parentId
const open = (t: Task) => t.status === 'open'

/** Priority first, then tasks with a time (earliest first), then manual order. */
function comparePriority(a: Task, b: Task): number {
  return (
    a.priority - b.priority ||
    (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99') ||
    a.order - b.order
  )
}

/** Earliest due date first (undated last), then by priority. */
function compareDate(a: Task, b: Task): number {
  return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || comparePriority(a, b)
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort(comparePriority)
}

function sortByDateThenPriority(tasks: Task[]): Task[] {
  return [...tasks].sort(compareDate)
}

export function inboxTasks(tasks: Task[]): Task[] {
  return sortTasks(
    tasks.filter((t) => visible(t) && topLevel(t) && open(t) && !t.listId && !t.dueDate),
  )
}

export function todayTasks(tasks: Task[], today: string) {
  const active = tasks.filter((t) => visible(t) && topLevel(t) && open(t) && t.dueDate)
  return {
    overdue: sortByDateThenPriority(active.filter((t) => t.dueDate! < today)),
    today: sortTasks(active.filter((t) => t.dueDate === today)),
  }
}

/** Tasks completed today (local time), most recent first. */
export function doneToday(tasks: Task[], today: string): Task[] {
  return tasks
    .filter(
      (t) =>
        visible(t) &&
        topLevel(t) &&
        t.status === 'done' &&
        t.completedAt &&
        toISODate(new Date(t.completedAt)) === today,
    )
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
}

/** Open tasks grouped by due date, for each of the given dates. */
export function tasksByDate(tasks: Task[], dates: string[]): Map<string, Task[]> {
  const wanted = new Set(dates)
  const groups = new Map<string, Task[]>(dates.map((d) => [d, []]))
  for (const t of tasks) {
    if (visible(t) && topLevel(t) && open(t) && t.dueDate && wanted.has(t.dueDate)) {
      groups.get(t.dueDate)!.push(t)
    }
  }
  for (const [d, group] of groups) groups.set(d, sortTasks(group))
  return groups
}

export function listTasks(tasks: Task[], listId: string): Task[] {
  return sortByDateThenPriority(
    tasks.filter((t) => visible(t) && topLevel(t) && open(t) && t.listId === listId),
  )
}

export function tagTasks(tasks: Task[], tag: string): Task[] {
  return sortByDateThenPriority(
    tasks.filter((t) => visible(t) && topLevel(t) && open(t) && t.tags.includes(tag)),
  )
}

export function subtasksOf(tasks: Task[], parentId: string): Task[] {
  return tasks.filter((t) => visible(t) && t.parentId === parentId).sort((a, b) => a.order - b.order)
}

/** All tags in use on visible tasks, alphabetically. */
export function allTags(tasks: Task[]): string[] {
  const tags = new Set<string>()
  for (const t of tasks) if (visible(t) && open(t)) t.tags.forEach((tag) => tags.add(tag))
  return [...tags].sort((a, b) => a.localeCompare(b))
}

export function countOpenByList(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of tasks) {
    if (visible(t) && topLevel(t) && open(t) && t.listId) {
      counts.set(t.listId, (counts.get(t.listId) ?? 0) + 1)
    }
  }
  return counts
}

/** How long a task can sit untouched before the app asks "Still want this?" */
export const STALE_AFTER_DAYS = 14

/**
 * Open tasks nobody has touched in a while: no date (or long overdue), not repeating,
 * and not edited, rescheduled or reviewed for STALE_AFTER_DAYS. Oldest first.
 */
export function staleTasks(tasks: Task[], today: string, now: Date = new Date()): Task[] {
  const cutoff = new Date(now.getTime() - STALE_AFTER_DAYS * 86_400_000).toISOString()
  const oldDate = new Date(fromISODate(today).getTime() - STALE_AFTER_DAYS * 86_400_000)
  const oldDateISO = toISODate(oldDate)
  return tasks
    .filter(
      (t) =>
        visible(t) &&
        topLevel(t) &&
        open(t) &&
        !t.recurrence &&
        (t.dueDate === null || t.dueDate < oldDateISO) &&
        t.updatedAt < cutoff,
    )
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
}

/** Sum of time estimates, and how many tasks have one. */
export function totalEstimate(tasks: Task[]): { minutes: number; estimated: number } {
  let minutes = 0
  let estimated = 0
  for (const t of tasks) {
    if (t.estimateMinutes) {
      minutes += t.estimateMinutes
      estimated++
    }
  }
  return { minutes, estimated }
}

/**
 * Search across every task: title, notes, tags, list name, and the parent's title for steps.
 * Every word typed must match somewhere. Open tasks first (soonest due), then done ones (most recent).
 */
export function searchTasks(
  tasks: Task[],
  lists: { id: string; name: string }[],
  query: string,
  options: { includeDone?: boolean } = {},
): Task[] {
  const words = query.toLowerCase().trim().replace(/^#/, '').split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const listName = new Map(lists.map((l) => [l.id, l.name.toLowerCase()]))
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const haystack = (t: Task) =>
    [
      t.title,
      t.notes,
      t.tags.map((tag) => `#${tag}`).join(' '),
      t.listId ? listName.get(t.listId) : '',
      t.parentId ? byId.get(t.parentId)?.title : '',
    ]
      .join('\n')
      .toLowerCase()
  const matches = tasks.filter(
    (t) => visible(t) && (options.includeDone || open(t)) && words.every((w) => haystack(t).includes(w.replace(/^#/, ''))),
  )
  return matches.sort(
    (a, b) =>
      Number(a.status === 'done') - Number(b.status === 'done') ||
      (a.status === 'done'
        ? (b.completedAt ?? '').localeCompare(a.completedAt ?? '')
        : compareDate(a, b)),
  )
}

export interface TaskGroup {
  key: string
  label: string
  /** e.g. the list a section belongs to, shown smaller before the label. */
  parent?: string
  tasks: Task[]
}

/** Every open task, grouped by when it's due: overdue, today, tomorrow, this week, later, no date. */
export function allByDate(tasks: Task[], today: string): TaskGroup[] {
  const active = tasks.filter((t) => visible(t) && topLevel(t) && open(t))
  const day = (n: number) => {
    const d = fromISODate(today)
    d.setDate(d.getDate() + n)
    return toISODate(d)
  }
  const tomorrow = day(1)
  const weekEnd = day(7)
  const buckets: [string, string, (t: Task) => boolean][] = [
    ['overdue', 'Overdue', (t) => !!t.dueDate && t.dueDate < today],
    ['today', 'Today', (t) => t.dueDate === today],
    ['tomorrow', 'Tomorrow', (t) => t.dueDate === tomorrow],
    ['week', 'Next 7 days', (t) => !!t.dueDate && t.dueDate > tomorrow && t.dueDate <= weekEnd],
    ['later', 'Later', (t) => !!t.dueDate && t.dueDate > weekEnd],
    ['none', 'No date', (t) => !t.dueDate],
  ]
  return buckets
    .map(([key, label, test]) => ({ key, label, tasks: sortByDateThenPriority(active.filter(test)) }))
    .filter((g) => g.tasks.length > 0)
}

/** Every open task, grouped by list and section (in your order), with Inbox last. */
export function allByList(tasks: Task[], lists: List[], sections: Section[]): TaskGroup[] {
  const active = tasks.filter((t) => visible(t) && topLevel(t) && open(t))
  const listIds = new Set(lists.map((l) => l.id))
  const groups: TaskGroup[] = []
  for (const list of lists) {
    const inList = active.filter((t) => t.listId === list.id)
    const listSections = sections.filter((sec) => sec.listId === list.id)
    const sectionIds = new Set(listSections.map((sec) => sec.id))
    const loose = inList.filter((t) => !t.sectionId || !sectionIds.has(t.sectionId))
    if (loose.length) groups.push({ key: list.id, label: list.name, tasks: sortByDateThenPriority(loose) })
    for (const sec of listSections) {
      const inSection = inList.filter((t) => t.sectionId === sec.id)
      if (inSection.length) {
        groups.push({ key: sec.id, label: sec.name, parent: list.name, tasks: sortByDateThenPriority(inSection) })
      }
    }
  }
  // No list, or a list that was deleted.
  const inbox = active.filter((t) => !t.listId || !listIds.has(t.listId))
  if (inbox.length) groups.push({ key: 'inbox', label: 'Inbox', tasks: sortByDateThenPriority(inbox) })
  return groups
}
