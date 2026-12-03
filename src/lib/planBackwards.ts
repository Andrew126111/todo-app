import { addDays, fromISODate, toISODate } from './dates'

/**
 * "Plan backwards": spread study sessions over the days before a deadline (an exam, a paper),
 * so each one shows up on Today when it's time, instead of everything landing on the last day.
 *
 * - The last session is always a final review, the day before.
 * - The others are spread evenly from today, picking the lightest day in each stretch.
 * - Steps you already wrote for the task are shared out between the sessions, in order.
 */

export interface PlannedSession {
  title: string
  dueDate: string
  notes: string
}

/** Days you can still study before the deadline: today up to the day before. */
export function studyDays(today: string, deadline: string): string[] {
  const days: string[] = []
  for (let d = fromISODate(today); toISODate(d) < deadline; d = addDays(d, 1)) days.push(toISODate(d))
  return days
}

export function planSessions({
  title,
  today,
  deadline,
  count,
  steps = [],
  load = () => 0,
}: {
  title: string
  today: string
  deadline: string
  /** How many sessions, including the final review. */
  count: number
  /** Steps of the task that aren't done yet. */
  steps?: string[]
  /** Minutes already planned on a day, so busy days are avoided. */
  load?: (date: string) => number
}): PlannedSession[] {
  const days = studyDays(today, deadline)
  const n = Math.min(count, days.length)
  if (n < 1) return []
  const review = days[days.length - 1]
  if (n === 1) return [finalReview(title, review)]

  // Split the remaining days into n-1 stretches and take the lightest day of each (earliest on ties).
  const pool = days.slice(0, -1)
  const picked: string[] = []
  for (let i = 0; i < n - 1; i++) {
    const stretch = pool.slice(Math.floor((i * pool.length) / (n - 1)), Math.floor(((i + 1) * pool.length) / (n - 1)))
    const options = stretch.length ? stretch : [pool[Math.min(i, pool.length - 1)]]
    picked.push(options.reduce((best, d) => (load(d) < load(best) ? d : best)))
  }

  const sessions = picked.map((date, i) => {
    const mine = steps.slice(Math.floor((i * steps.length) / (n - 1)), Math.floor(((i + 1) * steps.length) / (n - 1)))
    return {
      title: `Study for ${title} (${i + 1} of ${n - 1})`,
      dueDate: date,
      notes: mine.length ? mine.map((s) => `- ${s}`).join('\n') : '',
    }
  })
  return [...sessions, finalReview(title, review)]
}

function finalReview(title: string, date: string): PlannedSession {
  return { title: `Final review: ${title}`, dueDate: date, notes: 'Go over your notes and the mistakes you made. Then rest.' }
}
