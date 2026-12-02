import type { FocusSession, Task, TaskEvent } from '../db/types'
import { addDays, formatMinutes, fromISODate, toISODate } from './dates'
import { percent, plural } from './stats'

/**
 * Weekly review: numbers for a Monday–Sunday week, and a written summary built
 * from rules and sentence templates, so it always reflects your real data.
 */

export interface WeekData {
  tasks: Task[]
  events: TaskEvent[]
  sessions: FocusSession[]
}

export interface WeekStats {
  /** Monday, YYYY-MM-DD */
  start: string
  /** Sunday, YYYY-MM-DD */
  end: string
  completed: number
  created: number
  /** Open tasks that were due this week. */
  unfinished: number
  postponed: number
  focusMinutes: number
  sessions: number
  abandonedSessions: number
  onTime: number
  late: number
  /** Completions per day, Monday first. */
  byDay: number[]
}

/** Monday of the week containing a date. */
export function mondayOf(iso: string): string {
  const d = fromISODate(iso)
  return toISODate(addDays(d, -((d.getDay() + 6) % 7)))
}

/** Thursday–Sunday review the current week; Monday–Wednesday the week before. */
export function weekToReview(today: string): string {
  const d = fromISODate(today)
  const monday = mondayOf(today)
  return (d.getDay() + 6) % 7 >= 3 ? monday : toISODate(addDays(fromISODate(monday), -7))
}

/** Suggest the review on your chosen day, or early in the next week if you missed it. */
export function reviewDue(today: string, reviewDay: number, lastReviewWeek: string | null): boolean {
  const week = weekToReview(today)
  if (week === lastReviewWeek) return false
  const day = fromISODate(today).getDay()
  return day === reviewDay || (week !== mondayOf(today) && (day === 1 || day === 2))
}

const localDate = (timestamp: string) => toISODate(new Date(timestamp))

export function weekStats(data: WeekData, start: string): WeekStats {
  const end = toISODate(addDays(fromISODate(start), 6))
  const inWeek = (date: string) => date >= start && date <= end
  const top = data.tasks.filter((t) => !t.deletedAt && !t.parentId)

  const done = top.filter((t) => t.status === 'done' && t.completedAt && inWeek(localDate(t.completedAt)))
  const byDay = [0, 0, 0, 0, 0, 0, 0]
  let onTime = 0
  let late = 0
  for (const t of done) {
    const date = localDate(t.completedAt!)
    byDay[(fromISODate(date).getDay() + 6) % 7]++
    if (t.dueDate) {
      if (date <= t.dueDate) onTime++
      else late++
    }
  }

  const sessions = data.sessions.filter((s) => s.endedAt && inWeek(localDate(s.startedAt)))
  return {
    start,
    end,
    completed: done.length,
    created: top.filter((t) => inWeek(localDate(t.createdAt))).length,
    unfinished: top.filter((t) => t.status === 'open' && t.dueDate && inWeek(t.dueDate)).length,
    postponed: data.events.filter((e) => e.type === 'postponed' && inWeek(localDate(e.at))).length,
    focusMinutes: Math.round(sessions.reduce((sum, s) => sum + s.activeSeconds, 0) / 60),
    sessions: sessions.length,
    abandonedSessions: sessions.filter((s) => s.outcome === 'abandoned').length,
    onTime,
    late,
    byDay,
  }
}

export type SuggestionAction =
  | { kind: 'breakdown'; taskId: string }
  | { kind: 'reviewOld' }
  | { kind: 'sortInbox' }
  | { kind: 'focus' }

export interface Suggestion {
  id: string
  text: string
  /** The evidence behind it. */
  why: string
  action?: SuggestionAction
}

export interface WeekSummary {
  wentWell: string[]
  stuck: string[]
  suggestions: Suggestion[]
}

export interface SummaryContext {
  /** Open tasks postponed 3+ times, most postponed first. */
  stuckTasks: { task: Task; postponed: number; hasSteps: boolean }[]
  staleCount: number
  inboxCount: number
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function summarizeWeek(week: WeekStats, previous: WeekStats, ctx: SummaryContext): WeekSummary {
  const wentWell: string[] = []
  const stuck: string[] = []
  const suggestions: Suggestion[] = []

  // What went well
  if (week.completed > 0) {
    const more = week.completed - previous.completed
    wentWell.push(
      `You finished ${plural(week.completed, 'task')}` +
        (previous.completed > 0 && more > 0 ? `, ${more} more than last week.` : '.'),
    )
  }
  const most = Math.max(...week.byDay)
  // Only name a best day if it's the only one with that many.
  if (week.completed >= 3 && week.byDay.filter((n) => n === most).length === 1) {
    const best = week.byDay.indexOf(most)
    wentWell.push(`Your best day was ${DAYS[best]}, with ${most} done.`)
  }
  const dated = week.onTime + week.late
  if (dated >= 3 && week.onTime / dated >= 0.7) {
    wentWell.push(`${week.onTime} of ${dated} tasks with a date were done on time.`)
  }
  if (week.sessions > 0) {
    wentWell.push(`You focused for ${formatMinutes(week.focusMinutes)} over ${plural(week.sessions, 'session')}.`)
  }
  if (!wentWell.length) wentWell.push('A quiet week. That happens, and next week starts fresh.')

  // What got stuck
  if (week.postponed >= 3) stuck.push(`Tasks were pushed back ${week.postponed} times.`)
  for (const { task, postponed } of ctx.stuckTasks.slice(0, 3)) {
    stuck.push(`“${task.title}” has been postponed ${postponed} times.`)
  }
  if (week.unfinished > 0) {
    stuck.push(`${plural(week.unfinished, 'task')} due this week ${week.unfinished === 1 ? 'is' : 'are'} still open.`)
  }
  if (previous.completed > 0 && week.completed < previous.completed) {
    stuck.push(`You finished fewer than last week (${week.completed} vs ${previous.completed}).`)
  }

  // Suggestions: a few realistic ones, most useful first.
  const toBreak = ctx.stuckTasks.find((s) => !s.hasSteps)
  if (toBreak) {
    suggestions.push({
      id: `breakdown:${toBreak.task.id}`,
      text: `Break “${toBreak.task.title}” into smaller steps`,
      why: `It's been postponed ${toBreak.postponed} times. A small first step is easier to start.`,
      action: { kind: 'breakdown', taskId: toBreak.task.id },
    })
  }
  const planned = week.completed + week.unfinished
  if (week.unfinished >= 3 && week.unfinished > week.completed) {
    suggestions.push({
      id: 'lighter',
      text: 'Plan fewer tasks for each day',
      why: `${week.unfinished} of ${planned} tasks due this week weren't finished. A shorter list you can finish feels better than a long one you can't.`,
    })
  }
  if (week.sessions >= 4 && percent(week.abandonedSessions, week.sessions) >= 50) {
    suggestions.push({
      id: 'shorter-focus',
      text: 'Try shorter focus sessions',
      why: `${week.abandonedSessions} of ${week.sessions} sessions ended early.`,
      action: { kind: 'focus' },
    })
  } else if (week.sessions === 0 && week.completed > 0) {
    suggestions.push({
      id: 'try-focus',
      text: 'Try one focus session on your hardest task',
      why: 'Focus sessions show how long things really take, which makes planning easier.',
      action: { kind: 'focus' },
    })
  }
  if (ctx.staleCount > 0) {
    suggestions.push({
      id: 'stale',
      text: `Look over ${plural(ctx.staleCount, 'old task')}`,
      why: `${ctx.staleCount === 1 ? 'It hasn’t' : 'They haven’t'} been touched in over 2 weeks. Keep, snooze, or let go.`,
      action: { kind: 'reviewOld' },
    })
  }
  if (ctx.inboxCount >= 5) {
    suggestions.push({
      id: 'inbox',
      text: `Sort your Inbox (${ctx.inboxCount})`,
      why: 'Unsorted tasks are easy to forget.',
      action: { kind: 'sortInbox' },
    })
  }

  return { wentWell, stuck, suggestions: suggestions.slice(0, 3) }
}
