import type { Recurrence } from '../db/recurrence'
import type { Effort, List, Priority } from '../db/types'
import { addDays, fromISODate, toISODate } from './dates'
import { normalizeTag } from './tags'

/**
 * Turns plain text like "call mom fri 6pm #family !1 @personal ~30m"
 * into task fields. Everything it recognizes is removed from the title
 * and reported as a token, so the UI can highlight it.
 *
 * Written by hand (no date library) so the rules are predictable and tested.
 */

export type TokenKind = 'date' | 'time' | 'recurrence' | 'priority' | 'tag' | 'list' | 'estimate' | 'effort'

export interface Token {
  kind: TokenKind
  start: number
  end: number
  text: string
}

export interface ParsedTask {
  title: string
  dueDate: string | null
  dueTime: string | null
  recurrence: Recurrence | null
  priority: Priority | null
  tags: string[]
  listId: string | null
  estimateMinutes: number | null
  effort: Effort | null
  tokens: Token[]
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
// Full names and common abbreviations. "sat"/"sun" alone are too often normal words,
// so they only count after a word like "on", "next" or "every" (see DAY_SAFE).
const DAY_WORD =
  'monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun'
const DAY_SAFE = 'monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sunday'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_WORD =
  'january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec'

const dayIndex = (word: string) => DAYS.indexOf(word.slice(0, 3).toLowerCase() as (typeof DAYS)[number])
const monthIndex = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase())

/** Word boundary that also works next to symbols like # @ ! ~ * */
const B = '(?<![\\p{L}\\p{N}_])'
const E = '(?![\\p{L}\\p{N}_])'

interface Matcher {
  kind: TokenKind
  regex: RegExp
  /** Returns false to reject a match (e.g. invalid date). */
  apply: (m: RegExpExecArray, out: ParsedTask, ctx: Context) => boolean
  repeat?: boolean
}

interface Context {
  today: string
  lists: Pick<List, 'id' | 'name'>[]
  /** The day you're adding to (like a day picked on the calendar). A time typed alone goes on it. */
  defaultDate?: string | null
}

const re = (source: string) => new RegExp(source, 'giu')

function nextWeekday(today: string, day: number, skipWeek = false): string {
  const start = fromISODate(today)
  let diff = (day - start.getDay() + 7) % 7
  if (diff === 0) diff = 7
  if (skipWeek) diff += 7
  return toISODate(addDays(start, diff))
}

function to24h(hour: number, minute: number, meridiem: string | undefined): string | null {
  if (minute > 59) return null
  if (meridiem) {
    if (hour < 1 || hour > 12) return null
    const pm = meridiem.toLowerCase().startsWith('p')
    hour = (hour % 12) + (pm ? 12 : 0)
  } else if (hour > 23) {
    return null
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** A calendar date this year, or next year if it has already passed. */
function upcomingDate(today: string, month: number, day: number, year?: number): string | null {
  const t = fromISODate(today)
  let y = year ?? t.getFullYear()
  if (year !== undefined && year < 100) y = 2000 + year
  const d = new Date(y, month, day)
  if (d.getMonth() !== month) return null // e.g. Feb 30
  if (year === undefined && d < t) d.setFullYear(y + 1)
  return toISODate(d)
}

const MATCHERS: Matcher[] = [
  // ----- recurrence -----
  {
    kind: 'recurrence',
    regex: re(`${B}every\\s+(other\\s+)?(\\d+\\s+)?(day|weekday|week|month|year)s?${E}`),
    apply: (m, out) => {
      const unit = m[3].toLowerCase()
      const interval = m[1] ? 2 : m[2] ? Number(m[2]) : 1
      if (interval < 1 || interval > 365) return false
      out.recurrence =
        unit === 'weekday'
          ? { freq: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5] }
          : { freq: unit as Recurrence['freq'], interval }
      return true
    },
  },
  {
    kind: 'recurrence',
    regex: re(`${B}every\\s+((?:${DAY_WORD})(?:\\s*(?:,|and|&)\\s*(?:${DAY_WORD}))*)${E}`),
    apply: (m, out) => {
      const days = [...new Set(m[1].split(/\s*(?:,|and|&)\s*/i).map(dayIndex))].sort()
      out.recurrence = { freq: 'week', interval: 1, weekdays: days }
      return true
    },
  },

  // ----- dates -----
  {
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?(today|tonight|tomorrow|tmrw|tmr)${E}`),
    apply: (m, out, ctx) => {
      const w = m[1].toLowerCase()
      out.dueDate = w === 'today' || w === 'tonight' ? ctx.today : toISODate(addDays(fromISODate(ctx.today), 1))
      return true
    },
  },
  {
    kind: 'date',
    regex: re(`${B}in\\s+(a|an|\\d+)\\s+(day|week|month)s?${E}`),
    apply: (m, out, ctx) => {
      const n = /^an?$/i.test(m[1]) ? 1 : Number(m[1])
      const unit = m[2].toLowerCase()
      const t = fromISODate(ctx.today)
      if (unit === 'month') {
        const d = new Date(t.getFullYear(), t.getMonth() + n, t.getDate())
        out.dueDate = toISODate(d)
      } else {
        out.dueDate = toISODate(addDays(t, unit === 'week' ? n * 7 : n))
      }
      return true
    },
  },
  {
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?(next|this)\\s+(week|weekend|month)${E}`),
    apply: (m, out, ctx) => {
      const which = m[1].toLowerCase()
      const unit = m[2].toLowerCase()
      const t = fromISODate(ctx.today)
      if (unit === 'week') {
        // "next week" = next Monday; "this week" = Friday of this week (or today if past it).
        out.dueDate =
          which === 'next' ? nextWeekday(ctx.today, 1) : t.getDay() >= 5 || t.getDay() === 0 ? ctx.today : nextWeekday(ctx.today, 5)
      } else if (unit === 'weekend') {
        const sat = t.getDay() === 6 ? ctx.today : nextWeekday(ctx.today, 6)
        out.dueDate = which === 'next' ? toISODate(addDays(fromISODate(sat), 7)) : sat
      } else {
        out.dueDate =
          which === 'next' ? toISODate(new Date(t.getFullYear(), t.getMonth() + 1, 1)) : toISODate(new Date(t.getFullYear(), t.getMonth() + 1, 0))
      }
      return true
    },
  },
  {
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?weekend${E}`),
    apply: (_m, out, ctx) => {
      const t = fromISODate(ctx.today)
      out.dueDate = t.getDay() === 6 ? ctx.today : nextWeekday(ctx.today, 6)
      return true
    },
  },
  {
    // "next fri" (the one after the coming one), "on sat", "this sun"
    kind: 'date',
    regex: re(`${B}(next|this|on|by|due)\\s+(${DAY_WORD})${E}`),
    apply: (m, out, ctx) => {
      out.dueDate = nextWeekday(ctx.today, dayIndex(m[2]), m[1].toLowerCase() === 'next')
      return true
    },
  },
  {
    kind: 'date',
    regex: re(`${B}(${DAY_SAFE})${E}`),
    apply: (m, out, ctx) => {
      out.dueDate = nextWeekday(ctx.today, dayIndex(m[1]))
      return true
    },
  },
  {
    // "dec 12", "december 12th", "dec 12, 2027"
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?(${MONTH_WORD})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${E}`),
    apply: (m, out, ctx) => {
      const date = upcomingDate(ctx.today, monthIndex(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined)
      if (!date) return false
      out.dueDate = date
      return true
    },
  },
  {
    // "12 dec", "12th of december"
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_WORD})(?:,?\\s+(\\d{4}))?${E}`),
    apply: (m, out, ctx) => {
      const date = upcomingDate(ctx.today, monthIndex(m[2]), Number(m[1]), m[3] ? Number(m[3]) : undefined)
      if (!date) return false
      out.dueDate = date
      return true
    },
  },
  {
    // "12/25", "12/25/27" (month/day)
    kind: 'date',
    regex: re(`${B}(?:(?:due|by|on)\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2}|\\d{4}))?${E}`),
    apply: (m, out, ctx) => {
      const month = Number(m[1]) - 1
      if (month < 0 || month > 11) return false
      const date = upcomingDate(ctx.today, month, Number(m[2]), m[3] ? Number(m[3]) : undefined)
      if (!date) return false
      out.dueDate = date
      return true
    },
  },

  // ----- time -----
  {
    kind: 'time',
    // "6pm", "6 pm", "6:30pm", "6p" (single letter only when attached, so "2 a day" isn't 2am)
    regex: re(`${B}(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?(?:\\s*(am|pm)|(a|p))${E}`),
    apply: (m, out) => {
      const time = to24h(Number(m[1]), Number(m[2] ?? 0), m[3] ?? m[4])
      if (!time) return false
      out.dueTime = time
      return true
    },
  },
  {
    kind: 'time',
    regex: re(`${B}(?:at\\s+)?([01]?\\d|2[0-3]):([0-5]\\d)${E}`),
    apply: (m, out) => {
      out.dueTime = to24h(Number(m[1]), Number(m[2]), undefined)
      return out.dueTime !== null
    },
  },
  {
    kind: 'time',
    regex: re(`${B}(?:at\\s+)?(noon|midnight)${E}`),
    apply: (m, out) => {
      out.dueTime = m[1].toLowerCase() === 'noon' ? '12:00' : '00:00'
      return true
    },
  },

  // ----- symbols -----
  {
    kind: 'priority',
    regex: re(`${B}!([1-3])${E}`),
    apply: (m, out) => {
      out.priority = Number(m[1]) as Priority
      return true
    },
  },
  {
    kind: 'tag',
    repeat: true,
    regex: re(`(?<![\\p{L}\\p{N}_&])#([\\p{L}\\p{N}_-]+)`),
    apply: (m, out) => {
      const tag = normalizeTag(m[1])
      if (!tag || /^\d+$/.test(tag)) return false // "#1" is more likely a number than a tag
      if (!out.tags.includes(tag)) out.tags.push(tag)
      return true
    },
  },
  {
    kind: 'list',
    regex: re(`(?<![\\p{L}\\p{N}_.])@([\\p{L}\\p{N}_-]+)`),
    apply: (m, out, ctx) => {
      const wanted = normalizeTag(m[1])
      const list = ctx.lists.find((l) => normalizeTag(l.name) === wanted)
      if (!list) return false
      out.listId = list.id
      return true
    },
  },
  {
    kind: 'estimate',
    regex: re(`${B}~(\\d+(?:\\.\\d+)?)\\s*(m|min|mins|minutes?|h|hr|hrs|hours?)${E}`),
    apply: (m, out) => {
      const value = Number(m[1])
      const minutes = Math.round(m[2].toLowerCase().startsWith('h') ? value * 60 : value)
      if (minutes < 1 || minutes > 24 * 60) return false
      out.estimateMinutes = minutes
      return true
    },
  },
  {
    kind: 'effort',
    regex: re(`${B}\\*(easy|medium|med|hard)${E}`),
    apply: (m, out) => {
      const w = m[1].toLowerCase()
      out.effort = w === 'med' ? 'medium' : (w as Effort)
      return true
    },
  },
]

export function parseTaskInput(input: string, ctx: Context): ParsedTask {
  const out: ParsedTask = {
    title: '',
    dueDate: null,
    dueTime: null,
    recurrence: null,
    priority: null,
    tags: [],
    listId: null,
    estimateMinutes: null,
    effort: null,
    tokens: [],
  }
  const taken = new Array<boolean>(input.length).fill(false)
  const done = new Set<TokenKind>()

  for (const matcher of MATCHERS) {
    if (!matcher.repeat && done.has(matcher.kind)) continue
    matcher.regex.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = matcher.regex.exec(input))) {
      const start = m.index
      const end = start + m[0].length
      if (taken.slice(start, end).some(Boolean)) continue
      const snapshot = JSON.stringify(out)
      if (!matcher.apply(m, out, ctx)) {
        Object.assign(out, JSON.parse(snapshot))
        continue
      }
      taken.fill(true, start, end)
      out.tokens.push({ kind: matcher.kind, start, end, text: m[0] })
      done.add(matcher.kind)
      if (!matcher.repeat) break
    }
  }

  // A recurring task without a date starts on its first occurrence (today if it matches).
  if (out.recurrence && !out.dueDate) {
    const days = out.recurrence.weekdays
    const todayDay = fromISODate(ctx.today).getDay()
    out.dueDate =
      days?.length && !days.includes(todayDay)
        ? days.map((d) => nextWeekday(ctx.today, d)).sort()[0]
        : ctx.today
  }
  // A time with no date means the day you're adding to, or today.
  if (out.dueTime && !out.dueDate) out.dueDate = ctx.defaultDate ?? ctx.today

  out.tokens.sort((a, b) => a.start - b.start)
  out.title = cleanTitle(input, out.tokens)
  return out
}

/** Removes recognized parts and tidies leftover spaces and punctuation. */
function cleanTitle(input: string, tokens: Token[]): string {
  let title = ''
  let pos = 0
  for (const t of tokens) {
    title += input.slice(pos, t.start) + ' '
    pos = t.end
  }
  title += input.slice(pos)
  return title
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,;:-]+|[\s,;:-]+$/g, '')
    .trim()
}
