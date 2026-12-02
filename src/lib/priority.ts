import type { Task } from '../db/types'
import { formatDueDate, formatMinutes, formatTime, fromISODate } from './dates'
import { effortOf } from './energy'
import { plural } from './stats'

/**
 * Smart priority: a transparent score built from plain rules, so the app can
 * always explain why a task is ranked where it is. Higher score = do it sooner.
 */

export interface Factor {
  /** Plain words, e.g. "Overdue by 2 days". */
  label: string
  points: number
}

export interface Ranked {
  task: Task
  score: number
  factors: Factor[]
}

/** Whether right now is one of your stronger or weaker times of day (stage 11), if known. */
export type EnergyNow = 'strong' | 'weak' | null

export interface RankContext {
  /** Every task, to look up blockers and subtasks. */
  tasks: Task[]
  today: string
  postponeCounts: Map<string, number>
  now?: Date
  /** Hour your day usually ends, for "time left today". */
  dayEndHour?: number
  energyNow?: EnergyNow
}

export function scoreTask(task: Task, ctx: RankContext): Ranked {
  const now = ctx.now ?? new Date()
  const factors: Factor[] = []
  const add = (label: string, points: number) => factors.push({ label, points })

  // Deadline
  if (task.dueDate) {
    const days = dayDiff(ctx.today, task.dueDate)
    if (days < 0) {
      const late = -days
      add(late === 1 ? 'Overdue since yesterday' : `Overdue by ${late} days`, 40 + Math.min(late, 10) * 2)
    } else if (days === 0) {
      add('Due today', 25)
      if (task.dueTime) {
        const [h, m] = task.dueTime.split(':').map(Number)
        const until = h * 60 + m - (now.getHours() * 60 + now.getMinutes())
        if (until < 0) add(`Was due at ${formatTime(task.dueTime)}`, 20)
        else if (until <= 120) add(`Due at ${formatTime(task.dueTime)}, in ${formatMinutes(until)}`, 15)
        else add(`Due at ${formatTime(task.dueTime)}`, 5)
      }
    } else if (days === 1) {
      add('Due tomorrow', 12)
    } else if (days <= 3) {
      add(`Due ${formatDueDate(task.dueDate, ctx.today)}`, 6)
    }
  }

  // Your priority
  if (task.priority === 1) add('You marked it Must', 30)
  else if (task.priority === 2) add('You marked it Should', 15)

  // Pushed back before
  const postponed = ctx.postponeCounts.get(task.id) ?? 0
  if (postponed > 0) add(`Postponed ${postponed === 1 ? 'once' : `${postponed} times`}`, Math.min(postponed * 4, 20))

  // Already started
  const subtasks = ctx.tasks.filter((t) => t.parentId === task.id && !t.deletedAt)
  const subDone = subtasks.filter((t) => t.status === 'done').length
  if (subDone > 0 && subDone < subtasks.length) add(`Already started (${subDone} of ${subtasks.length} steps)`, 5)

  // Size vs time left
  if (task.estimateMinutes) {
    const minutesLeft = (ctx.dayEndHour ?? 22) * 60 - (now.getHours() * 60 + now.getMinutes())
    if (task.estimateMinutes <= 15) add(`Quick: about ${formatMinutes(task.estimateMinutes)}`, 6)
    else if (minutesLeft > 0 && task.estimateMinutes > minutesLeft) {
      add(`Needs ${formatMinutes(task.estimateMinutes)}, about ${formatMinutes(minutesLeft)} left today`, -8)
    }
  }

  // Energy (only once the app knows your strong and weak times)
  const effort = effortOf(task)
  if (effort && ctx.energyNow) {
    if (effort === 'hard' && ctx.energyNow === 'strong') add('Hard task, and this is one of your strong times', 10)
    if (effort === 'hard' && ctx.energyNow === 'weak') add('Hard task at a time your energy is usually lower', -6)
    if (effort === 'easy' && ctx.energyNow === 'weak') add('Easy task for a lower-energy time', 5)
  }

  // Blocked by another task
  const blockers = task.blockedBy
    .map((id) => ctx.tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t && t.status === 'open' && !t.deletedAt)
  if (blockers.length) {
    add(
      blockers.length === 1 ? `Waiting on “${blockers[0].title}”` : `Waiting on ${plural(blockers.length, 'other task')}`,
      -60,
    )
  }

  return { task, score: factors.reduce((sum, f) => sum + f.points, 0), factors }
}

/** Highest score first. Ties: earlier time, then your priority, then your order. */
export function rankTasks(tasks: Task[], ctx: RankContext): Ranked[] {
  return tasks
    .map((t) => scoreTask(t, ctx))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.task.dueTime ?? '99:99').localeCompare(b.task.dueTime ?? '99:99') ||
        a.task.priority - b.task.priority ||
        a.task.order - b.task.order,
    )
}

/** Your own order (from dragging). */
export function manualOrder(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => a.order - b.order)
}

/** The reasons that pushed a task up, then the ones holding it back. */
export function explain(ranked: Ranked): { up: Factor[]; down: Factor[] } {
  const up = ranked.factors.filter((f) => f.points > 0).sort((a, b) => b.points - a.points)
  const down = ranked.factors.filter((f) => f.points < 0).sort((a, b) => a.points - b.points)
  return { up, down }
}

/** Order value that puts a task between two neighbours after a drag. */
export function orderBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return Date.now()
  if (before === undefined) return after! - 1000
  if (after === undefined) return before + 1000
  return (before + after) / 2
}

function dayDiff(fromISO: string, toISO: string): number {
  return Math.round((fromISODate(toISO).getTime() - fromISODate(fromISO).getTime()) / 86_400_000)
}
