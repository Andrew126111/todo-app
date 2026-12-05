import { addDays, fromISODate, toISODate } from './dates'

/** The days to draw for a month: whole weeks, Sunday to Saturday, covering the 1st to the last day. */
export function monthGrid(month: string): string[] {
  const first = fromISODate(month)
  const start = addDays(first, -first.getDay())
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  const end = addDays(last, 6 - last.getDay())
  const days: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(toISODate(d))
  return days
}

/** The first of the month a date is in, as YYYY-MM-01. */
export function monthOf(date: string): string {
  return `${date.slice(0, 7)}-01`
}

export function shiftMonth(month: string, by: number): string {
  const d = fromISODate(month)
  return toISODate(new Date(d.getFullYear(), d.getMonth() + by, 1))
}
