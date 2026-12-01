import { addDays, fromISODate, toISODate } from '../lib/dates'

export interface Recurrence {
  freq: 'day' | 'week' | 'month' | 'year'
  /** every N days/weeks/months/years (>= 1) */
  interval: number
  /** Specific days of the week (0 = Sunday). Only used with freq 'week' and interval 1. */
  weekdays?: number[]
}

export const RECURRENCE_PRESETS: { label: string; rule: Recurrence }[] = [
  { label: 'Every day', rule: { freq: 'day', interval: 1 } },
  { label: 'Every weekday', rule: { freq: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5] } },
  { label: 'Every week', rule: { freq: 'week', interval: 1 } },
  { label: 'Every 2 weeks', rule: { freq: 'week', interval: 2 } },
  { label: 'Every month', rule: { freq: 'month', interval: 1 } },
  { label: 'Every year', rule: { freq: 'year', interval: 1 } },
]

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function sameRecurrence(a: Recurrence | null, b: Recurrence | null): boolean {
  if (!a || !b) return a === b
  const wa = a.weekdays ?? []
  const wb = b.weekdays ?? []
  return (
    a.freq === b.freq &&
    a.interval === b.interval &&
    wa.length === wb.length &&
    wa.every((d, i) => d === wb[i])
  )
}

/** Human-readable label, e.g. "Every 2 weeks" or "Every Mon, Wed". */
export function describeRecurrence(rule: Recurrence): string {
  const preset = RECURRENCE_PRESETS.find((p) => sameRecurrence(p.rule, rule))
  if (preset) return preset.label
  if (rule.weekdays?.length) return `Every ${rule.weekdays.map((d) => DAY_NAMES[d]).join(', ')}`
  const unit = rule.freq
  return rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`
}

/**
 * The next due date after a recurring task is completed.
 * Steps forward from the task's due date until the result is after today,
 * so finishing an overdue task doesn't create another overdue copy.
 */
export function nextDueDate(rule: Recurrence, dueISO: string, todayISO: string): string {
  const interval = Math.max(1, Math.floor(rule.interval))
  const base = fromISODate(dueISO)
  const today = fromISODate(todayISO)

  if (rule.freq === 'week' && rule.weekdays?.length) {
    const days = new Set(rule.weekdays)
    let d = base
    do d = addDays(d, 1)
    while (!days.has(d.getDay()) || d <= today)
    return toISODate(d)
  }

  for (let k = 1; ; k++) {
    const n = k * interval
    const candidate =
      rule.freq === 'day'
        ? addDays(base, n)
        : rule.freq === 'week'
          ? addDays(base, n * 7)
          : addMonthsClamped(base, rule.freq === 'month' ? n : n * 12)
    if (candidate > today) return toISODate(candidate)
  }
}

/** Adds months, keeping the original day of month where possible (Jan 31 + 1 month = Feb 28). */
function addMonthsClamped(base: Date, months: number): Date {
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(base.getDate(), lastDay))
  return target
}
