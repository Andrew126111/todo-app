import type { FocusSession, Task } from '../db/types'
import { addDays, fromISODate, toISODate } from './dates'
import { mondayOf } from './weekly'

/**
 * The numbers behind the Insights page's visuals: your week, your streak,
 * a heatmap of finished tasks, and the hours you focus.
 */

const localDate = (timestamp: string) => toISODate(new Date(timestamp))
const finished = (tasks: Task[]) => tasks.filter((t) => !t.deletedAt && t.status === 'done' && t.completedAt)

/** Tasks finished on each day (steps count too: they're real progress). */
export function doneByDay(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of finished(tasks)) {
    const d = localDate(t.completedAt!)
    counts.set(d, (counts.get(d) ?? 0) + 1)
  }
  return counts
}

/** Days in a row with at least one task finished. Today still counts as "in progress" until it ends. */
export function streak(byDay: Map<string, number>, today: string): { current: number; best: number } {
  let current = 0
  let d = fromISODate(today)
  if (!byDay.get(today)) d = addDays(d, -1)
  while (byDay.get(toISODate(d))) {
    current++
    d = addDays(d, -1)
  }
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const date of [...byDay.keys()].filter((k) => byDay.get(k)).sort()) {
    run = prev && toISODate(addDays(fromISODate(prev), 1)) === date ? run + 1 : 1
    best = Math.max(best, run)
    prev = date
  }
  return { current, best: Math.max(best, current) }
}

export interface WeekSummary {
  done: number
  lastWeekDone: number
  focusMinutes: number
  lastWeekFocusMinutes: number
  /** The weekday you finished the most on this week, if any. */
  bestDay: string | null
}

/** This week (from Monday) compared with last week. */
export function weekSummary(tasks: Task[], sessions: FocusSession[], today: string): WeekSummary {
  const start = mondayOf(today)
  const lastStart = toISODate(addDays(fromISODate(start), -7))
  const byDay = doneByDay(tasks)
  let done = 0
  let lastWeekDone = 0
  let bestDay: string | null = null
  let bestCount = 0
  for (const [date, n] of byDay) {
    if (date >= start && date <= today) {
      done += n
      if (n > bestCount) {
        bestCount = n
        bestDay = date
      }
    } else if (date >= lastStart && date < start) lastWeekDone += n
  }
  const minutes = (from: string, to: string) =>
    Math.round(
      sessions
        .filter((s) => s.endedAt && localDate(s.startedAt) >= from && localDate(s.startedAt) <= to)
        .reduce((sum, s) => sum + s.activeSeconds, 0) / 60,
    )
  return {
    done,
    lastWeekDone,
    focusMinutes: minutes(start, today),
    lastWeekFocusMinutes: minutes(lastStart, toISODate(addDays(fromISODate(start), -1))),
    bestDay,
  }
}

/** Minutes of focus started in each hour of the day (0–23), all time. */
export function focusByHour(sessions: FocusSession[]): number[] {
  const hours = Array.from({ length: 24 }, () => 0)
  for (const s of sessions) {
    if (!s.endedAt) continue
    hours[new Date(s.startedAt).getHours()] += s.activeSeconds / 60
  }
  return hours.map(Math.round)
}

/** The weeks to draw in the heatmap: `weeks` columns of Monday–Sunday, ending with this week. */
export function heatmapWeeks(today: string, weeks: number): string[][] {
  const thisMonday = fromISODate(mondayOf(today))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => toISODate(addDays(thisMonday, (w - weeks + 1) * 7 + d))),
  )
}
