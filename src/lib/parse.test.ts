import { describe, expect, it } from 'vitest'
import { parseTaskInput } from './parse'

// 2026-12-01 is a Tuesday.
const ctx = {
  today: '2026-12-01',
  lists: [
    { id: 'school', name: 'School' },
    { id: 'side', name: 'Side projects' },
  ],
}
const parse = (text: string) => parseTaskInput(text, ctx)

describe('dates', () => {
  it.each([
    ['call mom today', '2026-12-01'],
    ['call mom tonight', '2026-12-01'],
    ['call mom tomorrow', '2026-12-02'],
    ['call mom tmrw', '2026-12-02'],
    ['essay fri', '2026-12-04'],
    ['essay friday', '2026-12-04'],
    ['essay on fri', '2026-12-04'],
    ['essay next fri', '2026-12-11'],
    ['essay tue', '2026-12-08'], // same weekday means next week
    ['essay on sat', '2026-12-05'],
    ['essay saturday', '2026-12-05'],
    ['essay in 3 days', '2026-12-04'],
    ['essay in a week', '2026-12-08'],
    ['essay in 2 weeks', '2026-12-15'],
    ['essay next week', '2026-12-07'],
    ['essay this weekend', '2026-12-05'],
    ['essay dec 12', '2026-12-12'],
    ['essay December 12th', '2026-12-12'],
    ['essay 12 dec', '2026-12-12'],
    ['essay jan 5', '2027-01-05'],
    ['essay nov 5', '2027-11-05'], // already passed this year
    ['essay due dec 20, 2027', '2027-12-20'],
    ['essay 12/25', '2026-12-25'],
    ['essay by 1/15/27', '2027-01-15'],
  ])('%s → %s', (text, date) => {
    const p = parse(text)
    expect(p.dueDate).toBe(date)
    expect(p.title).toBe('essay'.length && text.startsWith('call') ? 'call mom' : 'essay')
  })

  it('rejects impossible dates and leaves them in the title', () => {
    const p = parse('essay feb 30')
    expect(p.dueDate).toBeNull()
    expect(p.title).toBe('essay feb 30')
  })

  it('does not treat "sat" or "sun" alone as days', () => {
    expect(parse('sat exam prep').dueDate).toBeNull()
    expect(parse('sit in the sun').title).toBe('sit in the sun')
  })
})

describe('times', () => {
  it.each([
    ['gym 6pm', '18:00'],
    ['gym 6 pm', '18:00'],
    ['gym at 6:30pm', '18:30'],
    ['gym 7am', '07:00'],
    ['gym 12am', '00:00'],
    ['gym 12pm', '12:00'],
    ['gym 18:45', '18:45'],
    ['gym at noon', '12:00'],
    ['gym 6p', '18:00'],
  ])('%s → %s', (text, time) => {
    const p = parse(text)
    expect(p.dueTime).toBe(time)
    expect(p.title).toBe('gym')
  })

  it('a time alone means today', () => {
    expect(parse('gym 6pm').dueDate).toBe('2026-12-01')
  })

  it('a time alone goes on the day you are adding to', () => {
    const p = parseTaskInput('work 6pm', { ...ctx, defaultDate: '2026-12-10' })
    expect(p).toMatchObject({ title: 'work', dueDate: '2026-12-10', dueTime: '18:00' })
    // A typed day still wins.
    expect(parseTaskInput('work fri 6pm', { ...ctx, defaultDate: '2026-12-10' }).dueDate).toBe('2026-12-04')
  })

  it('combines date and time in any order', () => {
    expect(parse('dentist fri at 3pm')).toMatchObject({ title: 'dentist', dueDate: '2026-12-04', dueTime: '15:00' })
    expect(parse('dentist 3pm fri')).toMatchObject({ title: 'dentist', dueDate: '2026-12-04', dueTime: '15:00' })
  })

  it('leaves non-times alone', () => {
    expect(parse('drink water 2 a day')).toMatchObject({ title: 'drink water 2 a day', dueTime: null })
    expect(parse('gym at 6').dueTime).toBeNull()
    expect(parse('score 25:00').dueTime).toBeNull()
  })
})

describe('recurrence', () => {
  it('every day starts today', () => {
    expect(parse('meditate every day')).toMatchObject({
      title: 'meditate',
      recurrence: { freq: 'day', interval: 1 },
      dueDate: '2026-12-01',
    })
  })

  it('every weekday / every other week / every 3 months', () => {
    expect(parse('standup every weekday').recurrence).toEqual({ freq: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5] })
    expect(parse('clean every other week').recurrence).toEqual({ freq: 'week', interval: 2 })
    expect(parse('haircut every 3 months').recurrence).toEqual({ freq: 'month', interval: 3 })
  })

  it('every mon and wed starts on the next of those days', () => {
    const p = parse('gym every mon and wed 7am')
    expect(p).toMatchObject({
      title: 'gym',
      recurrence: { freq: 'week', interval: 1, weekdays: [1, 3] },
      dueDate: '2026-12-02',
      dueTime: '07:00',
    })
  })

  it('every tue starts today when today is Tuesday', () => {
    expect(parse('trash every tue').dueDate).toBe('2026-12-01')
  })

  it('keeps an explicit start date', () => {
    expect(parse('rent every month dec 15')).toMatchObject({
      title: 'rent',
      recurrence: { freq: 'month', interval: 1 },
      dueDate: '2026-12-15',
    })
  })

  it('does not treat "weekly" in a title as a repeat', () => {
    expect(parse('weekly review')).toMatchObject({ title: 'weekly review', recurrence: null })
  })
})

describe('symbols', () => {
  it('reads priority, tags, list, estimate and effort', () => {
    const p = parse('write essay #english #Due-Soon !1 @school ~1.5h *hard')
    expect(p).toMatchObject({
      title: 'write essay',
      tags: ['english', 'due-soon'],
      priority: 1,
      listId: 'school',
      estimateMinutes: 90,
      effort: 'hard',
    })
  })

  it('matches multi-word lists written with dashes', () => {
    expect(parse('fix bug @side-projects').listId).toBe('side')
  })

  it('leaves unknown lists, emails and numbers alone', () => {
    expect(parse('ask @bob about it')).toMatchObject({ listId: null, title: 'ask @bob about it' })
    expect(parse('email me@school.com').listId).toBeNull()
    expect(parse('buy item #2')).toMatchObject({ tags: [], title: 'buy item #2' })
    expect(parse('worth !5').priority).toBeNull()
  })

  it('reads ~30m and ~45 min', () => {
    expect(parse('read ~30m').estimateMinutes).toBe(30)
    expect(parse('read ~45 min').estimateMinutes).toBe(45)
  })
})

describe('title and tokens', () => {
  it('handles everything together and reports token positions', () => {
    const text = 'Call mom fri 6pm #family !2'
    const p = parse(text)
    expect(p.title).toBe('Call mom')
    expect(p.tokens.map((t) => [t.kind, t.text])).toEqual([
      ['date', 'fri'],
      ['time', '6pm'],
      ['tag', '#family'],
      ['priority', '!2'],
    ])
    for (const t of p.tokens) expect(text.slice(t.start, t.end)).toBe(t.text)
  })

  it('tidies leftover punctuation', () => {
    expect(parse('essay, due fri').title).toBe('essay')
    expect(parse('call mom - tomorrow').title).toBe('call mom')
  })

  it('returns an empty title when only details were typed', () => {
    expect(parse('tomorrow 5pm').title).toBe('')
  })

  it('plain text stays as-is', () => {
    expect(parse('Buy milk')).toMatchObject({ title: 'Buy milk', dueDate: null, tokens: [] })
  })
})
