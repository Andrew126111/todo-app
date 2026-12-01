/** Today's date in the user's local timezone, as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

/** Formats a Date as a local YYYY-MM-DD string (not UTC). */
export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parses a local YYYY-MM-DD string into a Date at local midnight. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + days)
  return copy
}

/** Short relative label for a due date: "Today", "Tomorrow", "Yesterday", "Fri", or "Dec 12". */
export function formatDueDate(dueISO: string, todayISOValue: string): string {
  const due = fromISODate(dueISO)
  const today = fromISODate(todayISOValue)
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return due.toLocaleDateString(undefined, { weekday: 'long' })
  const sameYear = due.getFullYear() === today.getFullYear()
  return due.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/** "18:30" → "6:30 PM" in the user's locale. */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** "Tue Dec 1" */
export function formatShortDate(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** 90 → "1 hr 30 min" */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m ? `${h} hr ${m} min` : `${h} hr`
}
