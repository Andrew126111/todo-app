import type { Effort, EnergyCheckin, FocusSession, List, Task } from '../db/types'
import { formatTime } from './dates'
import { TIME_BUCKETS, timeBucket } from './insights'
import type { PeakTime } from './prefs'
import type { EnergyNow, Ranked } from './priority'
import { plural } from './stats'

/**
 * Energy-aware planning. Uses what you said about your best time of day, refined by
 * your energy check-ins and how focused you felt in sessions. It never claims to
 * measure "real" energy, and never moves a deadline.
 */

// ---------- effort ----------

const HARD = /\b(write|writing|essay|paper|report|thesis|study|exam|midterm|final|research|project|presentation|design|code|coding|build|plan|taxes|budget|apply|application|prepare|analy[sz]e|review chapter|learn)\b/i
const EASY = /\b(call|email|e-mail|text|message|reply|buy|pay|book|schedule|order|pick up|send|check|remind|cancel|renew|print|return|water|take out|sign|confirm|rsvp)\b/i

export interface EffortSuggestion {
  effort: Effort
  reason: string
}

/** Suggests an effort level from the title's words, or from how you rated other tasks in the same list. */
export function suggestEffort(title: string, listId: string | null, tasks: Task[], lists: List[] = []): EffortSuggestion | null {
  const hard = title.match(HARD)
  if (hard) return { effort: 'hard', reason: `“${hard[0].toLowerCase()}” usually takes real focus` }
  const easy = title.match(EASY)
  if (easy) return { effort: 'easy', reason: `“${easy[0].toLowerCase()}” is usually quick` }
  if (!listId) return null
  const rated = tasks.filter((t) => t.listId === listId && t.effort && !t.deletedAt)
  if (rated.length < 3) return null
  const counts = { easy: 0, medium: 0, hard: 0 }
  for (const t of rated) counts[t.effort!]++
  const effort = (Object.keys(counts) as Effort[]).reduce((a, b) => (counts[b] > counts[a] ? b : a))
  const name = lists.find((l) => l.id === listId)?.name ?? 'this list'
  return { effort, reason: `most of your ${name} tasks are ${effort}` }
}

/** The effort you set, or the one suggested from the title. */
export function effortOf(task: Task): Effort | null {
  return task.effort ?? suggestEffort(task.title, null, [])?.effort ?? null
}

/** Minutes to plan for a task with no estimate. */
export function defaultMinutes(task: Task): number {
  if (task.estimateMinutes) return task.estimateMinutes
  const effort = effortOf(task)
  return effort === 'hard' ? 60 : effort === 'easy' ? 15 : 30
}

// ---------- your energy through the day ----------

export type Bucket = 0 | 1 | 2 | 3

export interface EnergyProfile {
  strong: Bucket[]
  weak: Bucket[]
  /** What the profile is based on, in plain words. */
  basis: string[]
}

const PEAK_BUCKET: Record<PeakTime, Bucket> = { morning: 0, afternoon: 1, evening: 2, night: 3 }

/**
 * Each time of day gets a score: +1 for the time you said you work best,
 * plus how your check-ins and focus ratings there compare with your average
 * (only once there are at least 3 of them for that time).
 */
export function energyProfile(
  peak: PeakTime | null,
  checkins: EnergyCheckin[],
  sessions: FocusSession[],
): EnergyProfile {
  const scores = [0, 0, 0, 0]
  const basis: string[] = []
  if (peak) {
    scores[PEAK_BUCKET[peak]] += 1
    basis.push(`You said you work best in the ${peak}`)
  }

  const refine = (samples: { hour: number; value: number }[], scale: number, label: string) => {
    if (samples.length < 3) return
    const avg = samples.reduce((a, s) => a + s.value, 0) / samples.length
    const by = TIME_BUCKETS.map(() => [] as number[])
    for (const s of samples) by[timeBucket(s.hour)].push(s.value)
    let used = false
    by.forEach((values, i) => {
      if (values.length < 3) return
      const mean = values.reduce((a, b) => a + b, 0) / values.length
      scores[i] += ((mean - avg) / scale) * 1.5
      used = true
    })
    if (used) basis.push(`${plural(samples.length, label)}`)
  }
  refine(
    checkins.map((c) => ({ hour: new Date(c.at).getHours(), value: c.level })),
    2,
    'energy check-in',
  )
  refine(
    sessions
      .filter((s) => s.feedback?.focus)
      .map((s) => ({ hour: new Date(s.startedAt).getHours(), value: s.feedback!.focus! })),
    2,
    'rated focus session',
  )

  const strong = scores.map((s, i) => ({ s, i })).filter((x) => x.s >= 0.5).map((x) => x.i as Bucket)
  const weak = scores.map((s, i) => ({ s, i })).filter((x) => x.s <= -0.4).map((x) => x.i as Bucket)
  return { strong, weak, basis }
}

export function energyAt(profile: EnergyProfile, hour: number): EnergyNow {
  const b = timeBucket(hour) as Bucket
  if (profile.strong.includes(b)) return 'strong'
  if (profile.weak.includes(b)) return 'weak'
  // Outside your strong time, once you have one, counts as lower energy.
  if (profile.strong.length) return 'weak'
  return null
}

// ---------- plan my day ----------

export interface PlannedItem {
  task: Task
  /** Minutes since midnight. */
  start: number
  end: number
  energy: EnergyNow
  /** Why it's placed here. */
  note: string
  /** Has its own time, so it stays there. */
  fixed: boolean
}

export interface DayPlan {
  items: PlannedItem[]
  /** Tasks that don't fit before the end of your day. */
  overflow: Task[]
}

/** How far down the ranked list the planner looks to match a task to the time of day. */
const LOOKAHEAD = 3

/**
 * Lays today's tasks out from now until your day ends. Tasks with a time stay at
 * that time. The rest follow the smart ranking, except that within the next few,
 * hard tasks go to your strong times and easy ones to your weaker times.
 */
export function planDay(ranked: Ranked[], profile: EnergyProfile, now: Date, dayEndHour: number): DayPlan {
  const startOfPlan = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15
  const dayEnd = Math.max(dayEndHour * 60, startOfPlan)
  const items: PlannedItem[] = []

  const fixed = ranked.filter((r) => r.task.dueTime && toMinutes(r.task.dueTime) >= startOfPlan)
  for (const r of fixed) {
    const start = toMinutes(r.task.dueTime!)
    items.push({
      task: r.task,
      start,
      end: start + defaultMinutes(r.task),
      energy: energyAt(profile, Math.floor(start / 60) % 24),
      note: `Set for ${formatTime(r.task.dueTime!)}`,
      fixed: true,
    })
  }

  const queue = ranked.filter((r) => !fixed.includes(r)).map((r) => r.task)
  const overflow: Task[] = []
  let cursor = startOfPlan

  while (queue.length) {
    // Skip past any fixed task that starts now.
    const blocking = items.find((i) => i.fixed && i.start <= cursor && i.end > cursor)
    if (blocking) {
      cursor = blocking.end
      continue
    }
    const energy = energyAt(profile, Math.floor(cursor / 60) % 24)
    const window = queue.slice(0, LOOKAHEAD)
    let pick = window[0]
    let note = 'Next by priority'
    if (energy === 'strong') {
      const hard = window.find((t) => effortOf(t) === 'hard')
      if (hard) {
        pick = hard
        note = 'Hard task in one of your strong times'
      }
    } else if (energy === 'weak') {
      const easy = window.find((t) => effortOf(t) === 'easy')
      if (easy) {
        pick = easy
        note = 'Easy task for a lower-energy time'
      } else if (effortOf(pick) === 'hard' && window.some((t) => effortOf(t) !== 'hard')) {
        pick = window.find((t) => effortOf(t) !== 'hard')!
        note = 'Saving harder work for a stronger time'
      }
    }

    const length = defaultMinutes(pick)
    // Move past fixed tasks this one would overlap.
    const clash = items.find((i) => i.fixed && i.start < cursor + length && i.end > cursor)
    if (clash && clash.start > cursor && queue.some((t) => defaultMinutes(t) <= clash.start - cursor)) {
      // Something shorter fits before the fixed task: take that instead.
      pick = queue.find((t) => defaultMinutes(t) <= clash.start - cursor)!
      note = 'Fits before your next set time'
    } else if (clash) {
      cursor = clash.end
      continue
    }

    const minutes = defaultMinutes(pick)
    queue.splice(queue.indexOf(pick), 1)
    if (cursor + minutes > dayEnd) {
      overflow.push(pick)
      continue
    }
    items.push({ task: pick, start: cursor, end: cursor + minutes, energy, note, fixed: false })
    cursor += minutes
  }

  items.sort((a, b) => a.start - b.start)
  return { items, overflow }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** 570 → "9:30 AM" */
export function minutesLabel(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return formatTime(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
}
