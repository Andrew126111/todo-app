import { addDays, fromISODate, toISODate } from '../lib/dates'
import { useToday } from '../lib/useToday'

/** Common target dates for "move to…" buttons. */
export function useDateShortcuts() {
  const today = useToday()
  const base = fromISODate(today)
  const tomorrow = toISODate(addDays(base, 1))
  // Next Monday (a week from today if today is Monday).
  const nextWeek = toISODate(addDays(base, ((8 - base.getDay()) % 7) || 7))
  const inAWeek = toISODate(addDays(base, 7))
  return { today, tomorrow, nextWeek, inAWeek }
}
