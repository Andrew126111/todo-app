import type { Task } from '../db/types'
import { defaultMinutes } from './energy'

/**
 * The Upcoming page's "forecast": how full each day of the week is,
 * and which tasks could move off a packed day.
 */

export type Forecast = 'clear' | 'light' | 'busy' | 'packed'

/** Up to this many planned minutes a day is light; above BUSY_MINUTES it's packed. */
export const LIGHT_MINUTES = 150
export const BUSY_MINUTES = 300

export const FORECAST_LABEL: Record<Forecast, string> = {
  clear: 'Clear',
  light: 'Light',
  busy: 'Busy',
  packed: 'Packed',
}

/** Planned minutes for a day's tasks (estimates, or a guess from effort). */
export function dayMinutes(tasks: Task[]): number {
  return tasks.reduce((sum, t) => sum + defaultMinutes(t), 0)
}

export function forecastFor(tasks: Task[]): Forecast {
  if (!tasks.length) return 'clear'
  const minutes = dayMinutes(tasks)
  if (minutes <= LIGHT_MINUTES) return 'light'
  if (minutes <= BUSY_MINUTES) return 'busy'
  return 'packed'
}

export interface LightenSuggestion {
  /** The tasks to move, least important first. */
  tasks: Task[]
  to: string
  minutes: number
}

/**
 * For a packed day: the least important tasks that could move to the lightest
 * later day in the week, enough to bring this day back to "busy" at most.
 * Tasks that are a must, have a set time, or are due on a fixed day by recurrence stay put.
 *
 * `byLeastImportant` is the day's tasks ordered from least to most important.
 */
export function suggestLighten(
  day: string,
  byLeastImportant: Task[],
  week: Map<string, Task[]>,
): LightenSuggestion | null {
  const own = week.get(day) ?? []
  let excess = dayMinutes(own) - BUSY_MINUTES
  if (excess <= 0) return null

  const later = [...week.keys()].filter((d) => d > day)
  if (!later.length) return null
  const target = later.reduce((best, d) => (dayMinutes(week.get(d)!) < dayMinutes(week.get(best)!) ? d : best))
  let room = BUSY_MINUTES - dayMinutes(week.get(target)!)

  const picked: Task[] = []
  let minutes = 0
  for (const task of byLeastImportant) {
    if (excess <= 0) break
    if (task.priority === 1 || task.dueTime || task.recurrence) continue
    const m = defaultMinutes(task)
    if (m > room) continue
    picked.push(task)
    minutes += m
    excess -= m
    room -= m
  }
  return picked.length ? { tasks: picked, to: target, minutes } : null
}
