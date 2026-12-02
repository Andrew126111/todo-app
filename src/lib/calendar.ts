import type { Recurrence } from '../db/recurrence'
import type { Task } from '../db/types'
import { addDays, fromISODate, toISODate } from './dates'

/**
 * "Add to calendar": a standard .ics event for a task, with an alert.
 * Your phone's calendar then reminds you, with no server or push setup needed.
 *
 * Tasks with a time become an event at that time (alert 10 minutes before).
 * Tasks with only a date become an all-day event (alert at 9 AM that day).
 */

/** Minutes before a timed task that the alert goes off. */
export const ALERT_MINUTES_BEFORE = 10
/** Hour of the day an all-day task's alert goes off. */
export const ALL_DAY_ALERT_HOUR = 9

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

export function buildICS(task: Task, now = new Date(), appUrl = ''): string {
  if (!task.dueDate) throw new Error('A task needs a date to go on a calendar.')
  const date = task.dueDate.replaceAll('-', '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Doable//Tasks//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${task.id}@todo-app`,
    `DTSTAMP:${utcStamp(now)}`,
    `SUMMARY:${escapeText(task.title)}`,
  ]

  if (task.dueTime) {
    // Floating local time: the event stays at this clock time wherever the phone is.
    const start = `${date}T${task.dueTime.replace(':', '')}00`
    lines.push(`DTSTART:${start}`, `DURATION:PT${Math.max(task.estimateMinutes ?? 30, 5)}M`)
  } else {
    const next = toISODate(addDays(fromISODate(task.dueDate), 1)).replaceAll('-', '')
    lines.push(`DTSTART;VALUE=DATE:${date}`, `DTEND;VALUE=DATE:${next}`, 'TRANSP:TRANSPARENT')
  }

  if (task.recurrence) lines.push(`RRULE:${rrule(task.recurrence)}`)

  const notes = [task.notes.trim(), appUrl && `Open in Doable: ${appUrl}`].filter(Boolean).join('\n\n')
  if (notes) lines.push(`DESCRIPTION:${escapeText(notes)}`)
  if (appUrl) lines.push(`URL:${appUrl}`)

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(task.title)}`,
    task.dueTime ? `TRIGGER:-PT${ALERT_MINUTES_BEFORE}M` : `TRIGGER:PT${ALL_DAY_ALERT_HOUR}H`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  )
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function rrule(rule: Recurrence): string {
  const freq = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[rule.freq]
  const parts = [`FREQ=${freq}`]
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`)
  if (rule.freq === 'week' && rule.weekdays?.length) parts.push(`BYDAY=${rule.weekdays.map((d) => DAYS[d]).join(',')}`)
  return parts.join(';')
}

/** Saves the .ics file; on phones this opens the "Add to calendar" screen. */
export function addToCalendar(task: Task) {
  const appUrl = `${location.origin}${import.meta.env.BASE_URL}today?task=${task.id}`
  const blob = new Blob([buildICS(task, new Date(), appUrl)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName(task.title)}.ics`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function fileName(title: string): string {
  return title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'task'
}

function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Lines longer than 75 bytes are split, as the calendar format requires. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length
    if (size + n > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += ch
    size += n
  }
  parts.push(current)
  return parts.join('\r\n ')
}
