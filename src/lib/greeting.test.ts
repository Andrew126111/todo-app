import { describe, expect, it } from 'vitest'
import { greetingFor, periodOf } from './greeting'

describe('greetingFor', () => {
  it('uses the plain greeting when variety is off', () => {
    expect(greetingFor(9, '2026-12-02', 'Sam', false)).toBe('Good morning, Sam')
    expect(greetingFor(19, '2026-12-02', '', false)).toBe('Good evening')
    expect(greetingFor(2, '2026-12-02', 'Sam', false)).toBe('Hello, night owl')
  })
  it('uses only the first name', () => {
    expect(greetingFor(14, '2026-12-02', '  Sam Lee ', false)).toBe('Good afternoon, Sam')
  })
  it('stays the same within a part of the day', () => {
    expect(greetingFor(9, '2026-12-02', 'Sam')).toBe(greetingFor(11, '2026-12-02', 'Sam'))
  })
  it('changes across days, and reads cleanly without a name', () => {
    const seen = new Set<string>()
    for (let d = 1; d <= 28; d++) {
      const g = greetingFor(9, `2026-02-${String(d).padStart(2, '0')}`, '')
      expect(g).not.toMatch(/\{|,\s*[?]?$|, \?/)
      seen.add(g)
    }
    expect(seen.size).toBeGreaterThan(3)
  })
  it('splits the day into parts', () => {
    expect([4, 5, 12, 17, 22].map(periodOf)).toEqual(['night', 'morning', 'afternoon', 'evening', 'night'])
  })
})
