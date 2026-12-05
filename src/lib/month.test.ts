import { describe, expect, it } from 'vitest'
import { monthGrid, monthOf, shiftMonth } from './month'

describe('month helpers', () => {
  it('draws whole weeks from Sunday to Saturday', () => {
    const days = monthGrid('2026-12-01') // Dec 1, 2026 is a Tuesday; Dec 31 a Thursday.
    expect(days[0]).toBe('2026-11-29')
    expect(days.at(-1)).toBe('2027-01-02')
    expect(days.length % 7).toBe(0)
    expect(days).toContain('2026-12-31')
  })
  it('finds and moves between months', () => {
    expect(monthOf('2026-12-15')).toBe('2026-12-01')
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01')
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01')
  })
})
