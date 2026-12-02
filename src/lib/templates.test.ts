import { describe, expect, it } from 'vitest'
import type { Task } from '../db/types'
import { breakdownReason, splitSteps, suggestTemplate } from './templates'

describe('suggestTemplate', () => {
  it('matches common kinds of tasks', () => {
    expect(suggestTemplate('Study for chem midterm')?.id).toBe('exam')
    expect(suggestTemplate('History essay')?.id).toBe('paper')
    expect(suggestTemplate('Plan Japan trip')?.id).toBe('trip')
    expect(suggestTemplate('Apply to Stripe internship')?.id).toBe('job')
    expect(suggestTemplate('Buy milk')).toBeNull()
  })
})

describe('breakdownReason', () => {
  const task = { parentId: null, status: 'open', estimateMinutes: null } as Task
  it('nudges tasks that keep getting pushed back or are big', () => {
    expect(breakdownReason(task, 3, 0)).toContain('Postponed 3 times')
    expect(breakdownReason({ ...task, estimateMinutes: 180 }, 0, 0)).toContain('Over 2 hours')
  })
  it('stays quiet otherwise', () => {
    expect(breakdownReason(task, 2, 0)).toBeNull()
    expect(breakdownReason(task, 5, 2)).toBeNull()
    expect(breakdownReason({ ...task, status: 'done' }, 5, 0)).toBeNull()
  })
})

describe('splitSteps', () => {
  it('strips bullets and numbering', () => {
    expect(splitSteps('- one\n2. two\n\n• three\n[ ] four')).toEqual(['one', 'two', 'three', 'four'])
  })
})
