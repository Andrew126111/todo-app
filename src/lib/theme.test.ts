import { describe, expect, it } from 'vitest'
import { effectivePhase, phaseForHour } from './theme'

describe('phaseForHour', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [9, 'morning'],
    [10, 'midday'],
    [13, 'midday'],
    [14, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [19, 'evening'],
    [20, 'night'],
    [23, 'night'],
    [0, 'night'],
  ])('%i:00 → %s', (hour, phase) => {
    expect(phaseForHour(hour)).toBe(phase)
  })
})

describe('effectivePhase', () => {
  it('follows the sky by default, including night', () => {
    expect(effectivePhase('sky', 8, false)).toBe('morning')
    expect(effectivePhase('sky', 22, false)).toBe('night')
  })

  it('light never shows night; dark always does', () => {
    expect(effectivePhase('light', 22, true)).toBe('evening')
    expect(effectivePhase('dark', 8, false)).toBe('night')
  })

  it('system uses night when the OS is dark, otherwise the time of day without night', () => {
    expect(effectivePhase('system', 8, true)).toBe('night')
    expect(effectivePhase('system', 8, false)).toBe('morning')
    expect(effectivePhase('system', 22, false)).toBe('evening')
  })
})
