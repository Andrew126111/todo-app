import { describe, expect, it } from 'vitest'
import type { Task } from '../db/types'
import { buildICS, rrule } from './calendar'

function task(extra: Partial<Task> = {}): Task {
  return {
    id: 'abc', title: 'Dentist', notes: '', listId: null, tags: [], priority: 3, dueDate: '2026-12-04', dueTime: null,
    recurrence: null, estimateMinutes: null, effort: null, parentId: null, blockedBy: [], status: 'open',
    completedAt: null, deletedAt: null, order: 0, createdAt: '', updatedAt: '', ...extra,
  }
}
const now = new Date('2026-12-02T10:00:00Z')

describe('buildICS', () => {
  it('makes a timed event with an alert 10 minutes before', () => {
    const ics = buildICS(task({ dueTime: '15:00', estimateMinutes: 60 }), now)
    expect(ics).toContain('DTSTART:20261204T150000\r\n')
    expect(ics).toContain('DURATION:PT60M')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('DTSTAMP:20261202T100000Z')
  })
  it('makes an all-day event with a morning alert', () => {
    const ics = buildICS(task(), now)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261204')
    expect(ics).toContain('DTEND;VALUE=DATE:20261205')
    expect(ics).toContain('TRIGGER:PT9H')
  })
  it('escapes text and folds long lines', () => {
    const ics = buildICS(task({ title: 'Call mom, then dad; ask about ' + 'x'.repeat(80), notes: 'line 1\nline 2' }), now)
    expect(ics).toContain('SUMMARY:Call mom\\, then dad\\; ask about')
    expect(ics).toContain('DESCRIPTION:line 1\\nline 2')
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
  it('includes repeats', () => {
    expect(buildICS(task({ recurrence: { freq: 'week', interval: 1, weekdays: [1, 3] } }), now)).toContain(
      'RRULE:FREQ=WEEKLY;BYDAY=MO,WE',
    )
    expect(rrule({ freq: 'month', interval: 2 })).toBe('FREQ=MONTHLY;INTERVAL=2')
  })
  it('needs a date', () => {
    expect(() => buildICS(task({ dueDate: null }), now)).toThrow()
  })
})
