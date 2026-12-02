import type { EnergyCheckin, FocusSession, List, Task, TaskEvent } from '../db/types'
import { addDays, formatMinutes, fromISODate, toISODate } from './dates'
import { type Confidence, confidence, median, percent, plural } from './stats'
import { mondayOf } from './weekly'

/**
 * Insights: numbers and patterns from your own history. Every pattern carries how
 * many things it's based on and a confidence level, and is hidden until there's enough data.
 */

export interface InsightData {
  tasks: Task[]
  events: TaskEvent[]
  sessions: FocusSession[]
  checkins: EnergyCheckin[]
  lists: List[]
}

const localDate = (timestamp: string) => toISODate(new Date(timestamp))
const top = (t: Task) => !t.deletedAt && !t.parentId
const completedTasks = (tasks: Task[]) => tasks.filter((t) => top(t) && t.status === 'done' && t.completedAt)

export interface Overview {
  created: number
  completed: number
  /** Of the tasks created in the range, the share that's done. */
  completionRate: number
  onTime: number
  late: number
  overdueNow: number
  postponed: number
  focusMinutes: number
  sessions: number
}

/** Totals for the last `days` days, up to and including today. */
export function overview(data: InsightData, today: string, days: number): Overview {
  const since = toISODate(addDays(fromISODate(today), -(days - 1)))
  const inRange = (date: string) => date >= since && date <= today
  const created = data.tasks.filter((t) => top(t) && inRange(localDate(t.createdAt)))
  const done = completedTasks(data.tasks).filter((t) => inRange(localDate(t.completedAt!)))
  const dated = done.filter((t) => t.dueDate)
  const onTime = dated.filter((t) => localDate(t.completedAt!) <= t.dueDate!).length
  const sessions = data.sessions.filter((s) => s.endedAt && inRange(localDate(s.startedAt)))
  return {
    created: created.length,
    completed: done.length,
    completionRate: percent(created.filter((t) => t.status === 'done').length, created.length),
    onTime,
    late: dated.length - onTime,
    overdueNow: data.tasks.filter((t) => top(t) && t.status === 'open' && t.dueDate && t.dueDate < today).length,
    postponed: data.events.filter((e) => e.type === 'postponed' && inRange(localDate(e.at))).length,
    focusMinutes: Math.round(sessions.reduce((sum, s) => sum + s.activeSeconds, 0) / 60),
    sessions: sessions.length,
  }
}

/** Tasks finished in each of the last `weeks` weeks (Monday–Sunday), oldest first. */
export function weeklyTrend(tasks: Task[], today: string, weeks = 8): { start: string; completed: number }[] {
  const thisMonday = fromISODate(mondayOf(today))
  const result = Array.from({ length: weeks }, (_, i) => ({
    start: toISODate(addDays(thisMonday, -7 * (weeks - 1 - i))),
    completed: 0,
  }))
  for (const t of completedTasks(tasks)) {
    const monday = mondayOf(localDate(t.completedAt!))
    const bucket = result.find((w) => w.start === monday)
    if (bucket) bucket.completed++
  }
  return result
}

// ---------- patterns ----------

export interface Pattern {
  id: string
  title: string
  /** One or two plain sentences with your numbers in them. */
  text: string
  confidence: Exclude<Confidence, 'none'>
  /** Replaces the confidence badge (e.g. "Default" before there's any data). */
  badge?: string
  /** e.g. "Based on 23 finished tasks" */
  basis: string
  chart?: { label: string; value: number; detail: string }[]
  /** Tasks the pattern is about (e.g. ones that keep getting pushed back). */
  tasks?: Task[]
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export const TIME_BUCKETS = [
  { id: 'morning', label: 'Morning', range: '5 AM–12 PM', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', range: '12–5 PM', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', range: '5–10 PM', from: 17, to: 22 },
  { id: 'night', label: 'Night', range: '10 PM–5 AM', from: 22, to: 29 },
] as const

export function timeBucket(hour: number): number {
  const h = hour < 5 ? hour + 24 : hour
  return TIME_BUCKETS.findIndex((b) => h >= b.from && h < b.to)
}

/** Recent history only, so patterns follow how you work now. */
const PATTERN_DAYS = 90

export function patterns(data: InsightData, today: string, postponeCounts: Map<string, number>): Pattern[] {
  const since = toISODate(addDays(fromISODate(today), -PATTERN_DAYS))
  const done = completedTasks(data.tasks).filter((t) => localDate(t.completedAt!) >= since)
  const sessions = data.sessions.filter((s) => s.endedAt && localDate(s.startedAt) >= since)
  const result: Pattern[] = []
  const add = (p: Pattern | null) => p && result.push(p)

  add(bestDays(done))
  add(timeOfDay(done))
  for (const p of estimateAccuracy(data.tasks, sessions, data.lists)) add(p)
  add(focusLengths(sessions))
  add(energyByTime(data.checkins.filter((c) => localDate(c.at) >= since)))
  add(pushedBack(data.tasks, postponeCounts))
  return result
}

function bestDays(done: Task[]): Pattern | null {
  const c = confidence(done.length)
  if (c === 'none' || done.length < 10) return null
  const counts = [0, 0, 0, 0, 0, 0, 0]
  for (const t of done) counts[(new Date(t.completedAt!).getDay() + 6) % 7]++
  const best = counts.indexOf(Math.max(...counts))
  return {
    id: 'days',
    title: 'Your most productive days',
    text: standsOut(counts)
      ? `You finish the most on ${WEEKDAYS[best]}s: ${percent(counts[best], done.length)}% of your tasks.`
      : 'Your finished tasks are spread fairly evenly across the week.',
    confidence: c,
    basis: `Based on ${plural(done.length, 'finished task')}`,
    chart: counts.map((value, i) => ({ label: WEEKDAY_SHORT[i], value, detail: `${WEEKDAYS[i]}: ${plural(value, 'task')}` })),
  }
}

function timeOfDay(done: Task[]): Pattern | null {
  const c = confidence(done.length)
  if (c === 'none' || done.length < 10) return null
  const counts = TIME_BUCKETS.map(() => 0)
  for (const t of done) counts[timeBucket(new Date(t.completedAt!).getHours())]++
  const best = counts.indexOf(Math.max(...counts))
  return {
    id: 'time',
    title: 'When things get done',
    text: standsOut(counts)
      ? `Most of your tasks get checked off in the ${TIME_BUCKETS[best].label.toLowerCase()} (${percent(counts[best], done.length)}%).`
      : 'You check tasks off at all times of day, with no clear peak.',
    confidence: c,
    basis: `Based on ${plural(done.length, 'finished task')}`,
    chart: counts.map((value, i) => ({
      label: TIME_BUCKETS[i].label,
      value,
      detail: `${TIME_BUCKETS[i].label} (${TIME_BUCKETS[i].range}): ${plural(value, 'task')}`,
    })),
  }
}

/** Whether the biggest group is clearly above an even split (at least 25% more). */
function standsOut(counts: number[]): boolean {
  const total = counts.reduce((a, b) => a + b, 0)
  return counts.length > 1 && Math.max(...counts) >= (total / counts.length) * 1.25
}

/**
 * Estimate vs. actual focus time, per list. Only tasks that are done, had an estimate,
 * and were worked on in focus sessions count (time is never guessed).
 */
export function estimateAccuracy(tasks: Task[], sessions: FocusSession[], lists: List[]): Pattern[] {
  const actual = new Map<string, { seconds: number; sessions: number }>()
  for (const s of sessions) {
    if (!s.taskId) continue
    const a = actual.get(s.taskId) ?? { seconds: 0, sessions: 0 }
    actual.set(s.taskId, { seconds: a.seconds + s.activeSeconds, sessions: a.sessions + 1 })
  }
  const groups = new Map<string, { ratios: number[]; sessions: number }>()
  for (const t of tasks) {
    const a = actual.get(t.id)
    if (!a || t.status !== 'done' || !t.estimateMinutes || t.deletedAt) continue
    const key = t.listId ?? 'inbox'
    const g = groups.get(key) ?? { ratios: [], sessions: 0 }
    g.ratios.push(a.seconds / 60 / t.estimateMinutes)
    g.sessions += a.sessions
    groups.set(key, g)
  }
  const result: Pattern[] = []
  for (const [key, g] of groups) {
    if (g.ratios.length < 3) continue
    const ratio = median(g.ratios)
    const name = key === 'inbox' ? 'Inbox' : (lists.find((l) => l.id === key)?.name ?? 'Tasks')
    const diff = Math.round(Math.abs(ratio - 1) * 100)
    const text =
      diff < 10
        ? `${name} tasks took about as long as you estimated.`
        : `${name} tasks took ${diff}% ${ratio > 1 ? 'longer' : 'less time'} than you estimated.`
    result.push({
      id: `estimate:${key}`,
      title: 'Estimates vs. real time',
      text: `${text} Across ${plural(g.ratios.length, 'task')} and ${plural(g.sessions, 'focus session')}.`,
      confidence: g.ratios.length >= 10 ? 'medium' : 'early',
      basis: `Based on ${plural(g.ratios.length, 'task')} timed with focus mode`,
    })
  }
  return result
}

const LENGTH_BUCKETS = [
  { label: 'Up to 20 min', max: 20 },
  { label: '21–35 min', max: 35 },
  { label: '36–50 min', max: 50 },
  { label: 'Over 50 min', max: Infinity },
]

function focusLengths(sessions: FocusSession[]): Pattern | null {
  const c = confidence(sessions.length)
  if (c === 'none') return null
  const buckets = LENGTH_BUCKETS.map(() => ({ total: 0, completed: 0 }))
  for (const s of sessions) {
    const b = buckets[LENGTH_BUCKETS.findIndex((l) => s.plannedMinutes <= l.max)]
    b.total++
    if (s.outcome === 'completed') b.completed++
  }
  const used = buckets.map((b, i) => ({ ...b, i })).filter((b) => b.total > 0)
  const best = used.reduce((a, b) => (b.completed / b.total > a.completed / a.total ? b : a))
  const worst = used.reduce((a, b) => (b.completed / b.total < a.completed / a.total ? b : a))
  const finished = sessions.filter((s) => s.outcome === 'completed').length
  let text = `You finish ${percent(finished, sessions.length)}% of your focus sessions.`
  if (used.length > 1 && best !== worst) {
    text += ` Sessions of ${LENGTH_BUCKETS[best.i].label.toLowerCase()} go best (${percent(best.completed, best.total)}% finished); ${LENGTH_BUCKETS[worst.i].label.toLowerCase()} the least (${percent(worst.completed, worst.total)}%).`
  }
  return {
    id: 'focus',
    title: 'Focus sessions',
    text,
    confidence: c,
    basis: `Based on ${plural(sessions.length, 'session')}`,
    chart: buckets.map((b, i) => ({
      label: LENGTH_BUCKETS[i].label.replace(' min', ''),
      value: percent(b.completed, b.total),
      detail: b.total ? `${LENGTH_BUCKETS[i].label}: ${b.completed} of ${b.total} finished` : `${LENGTH_BUCKETS[i].label}: none yet`,
    })),
  }
}

function energyByTime(checkins: EnergyCheckin[]): Pattern | null {
  const c = confidence(checkins.length)
  if (c === 'none') return null
  const levels = TIME_BUCKETS.map(() => [] as number[])
  for (const ch of checkins) levels[timeBucket(new Date(ch.at).getHours())].push(ch.level)
  const averages = levels.map((l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0))
  const used = averages.map((avg, i) => ({ avg, i })).filter((x) => levels[x.i].length > 0)
  const best = used.reduce((a, b) => (b.avg > a.avg ? b : a))
  const overall = checkins.reduce((a, b) => a + b.level, 0) / checkins.length
  return {
    id: 'energy',
    title: 'Your energy',
    text:
      used.length > 1
        ? `Your energy check-ins are highest in the ${TIME_BUCKETS[best.i].label.toLowerCase()} (${best.avg.toFixed(1)} of 5).`
        : `Your energy averages ${overall.toFixed(1)} of 5. Check in at different times to see a pattern.`,
    confidence: c,
    basis: `Based on ${plural(checkins.length, 'check-in')}`,
    chart: averages.map((avg, i) => ({
      label: TIME_BUCKETS[i].label,
      value: Math.round(avg * 10) / 10,
      detail: levels[i].length ? `${TIME_BUCKETS[i].label}: ${avg.toFixed(1)} of 5 (${plural(levels[i].length, 'check-in')})` : `${TIME_BUCKETS[i].label}: no check-ins`,
    })),
  }
}

function pushedBack(tasks: Task[], postponeCounts: Map<string, number>): Pattern | null {
  const stuck = tasks
    .filter((t) => top(t) && t.status === 'open' && (postponeCounts.get(t.id) ?? 0) >= 3)
    .sort((a, b) => (postponeCounts.get(b.id) ?? 0) - (postponeCounts.get(a.id) ?? 0))
  if (!stuck.length) return null
  return {
    id: 'procrastination',
    title: 'Keeps getting pushed back',
    text: `${plural(stuck.length, 'task')} ${stuck.length === 1 ? 'has' : 'have'} been postponed 3 or more times. Breaking ${stuck.length === 1 ? 'it' : 'them'} into steps often helps.`,
    confidence: stuck.length >= 3 ? 'medium' : 'early',
    basis: 'From your postpone history',
    tasks: stuck.slice(0, 5),
  }
}

/** "2 hr 15 min" or "0 min" */
export function focusLabel(minutes: number) {
  return minutes ? formatMinutes(minutes) : '0 min'
}
