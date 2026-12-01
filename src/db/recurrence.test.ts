import { describe, expect, it } from 'vitest'
import { describeRecurrence, nextDueDate } from './recurrence'

describe('nextDueDate', () => {
  // 2026-12-01 is a Tuesday.
  const today = '2026-12-01'

  it('daily: next day', () => {
    expect(nextDueDate({ freq: 'day', interval: 1 }, '2026-12-01', today)).toBe('2026-12-02')
  })

  it('skips past dates when completing an overdue task', () => {
    expect(nextDueDate({ freq: 'day', interval: 1 }, '2026-11-25', today)).toBe('2026-12-02')
    expect(nextDueDate({ freq: 'week', interval: 1 }, '2026-11-23', today)).toBe('2026-12-07')
  })

  it('completing early moves one interval from the due date', () => {
    expect(nextDueDate({ freq: 'week', interval: 1 }, '2026-12-04', today)).toBe('2026-12-11')
  })

  it('every 2 weeks', () => {
    expect(nextDueDate({ freq: 'week', interval: 2 }, '2026-12-01', today)).toBe('2026-12-15')
  })

  it('weekdays: Friday goes to Monday', () => {
    const rule = { freq: 'week' as const, interval: 1, weekdays: [1, 2, 3, 4, 5] }
    expect(nextDueDate(rule, '2026-12-04', '2026-12-04')).toBe('2026-12-07')
    expect(nextDueDate(rule, '2026-12-01', today)).toBe('2026-12-02')
  })

  it('monthly keeps the day, clamping short months', () => {
    expect(nextDueDate({ freq: 'month', interval: 1 }, '2026-12-01', today)).toBe('2027-01-01')
    expect(nextDueDate({ freq: 'month', interval: 1 }, '2027-01-31', '2027-01-31')).toBe('2027-02-28')
    // From Jan 31, two months later is Mar 31 (no drift to the 28th).
    expect(nextDueDate({ freq: 'month', interval: 1 }, '2027-01-31', '2027-02-28')).toBe('2027-03-31')
  })

  it('yearly', () => {
    expect(nextDueDate({ freq: 'year', interval: 1 }, '2026-12-01', today)).toBe('2027-12-01')
  })
})

describe('describeRecurrence', () => {
  it('uses preset labels and falls back to a generic one', () => {
    expect(describeRecurrence({ freq: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5] })).toBe(
      'Every weekday',
    )
    expect(describeRecurrence({ freq: 'week', interval: 1, weekdays: [1, 3] })).toBe(
      'Every Mon, Wed',
    )
    expect(describeRecurrence({ freq: 'day', interval: 3 })).toBe('Every 3 days')
  })
})
