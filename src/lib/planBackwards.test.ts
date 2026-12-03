import { describe, expect, it } from 'vitest'
import { planSessions, studyDays } from './planBackwards'

describe('studyDays', () => {
  it('runs from today to the day before the deadline', () => {
    expect(studyDays('2026-12-02', '2026-12-05')).toEqual(['2026-12-02', '2026-12-03', '2026-12-04'])
    expect(studyDays('2026-12-02', '2026-12-02')).toEqual([])
  })
})

describe('planSessions', () => {
  const base = { title: 'Bio final', today: '2026-12-02', deadline: '2026-12-15' }

  it('ends with a final review the day before, and spreads the rest out', () => {
    const plan = planSessions({ ...base, count: 4 })
    expect(plan.map((s) => s.dueDate)).toEqual(['2026-12-02', '2026-12-06', '2026-12-10', '2026-12-14'])
    expect(plan.map((s) => s.title)).toEqual([
      'Study for Bio final (1 of 3)',
      'Study for Bio final (2 of 3)',
      'Study for Bio final (3 of 3)',
      'Final review: Bio final',
    ])
  })

  it('avoids busy days', () => {
    const plan = planSessions({ ...base, count: 2, load: (d) => (d === '2026-12-02' ? 300 : 0) })
    expect(plan[0].dueDate).toBe('2026-12-03')
  })

  it('shares out the steps you already wrote', () => {
    const plan = planSessions({ ...base, count: 3, steps: ['Topics', 'Notes', 'Practice', 'Mistakes'] })
    expect(plan[0].notes).toBe('- Topics\n- Notes')
    expect(plan[1].notes).toBe('- Practice\n- Mistakes')
  })

  it('fits into the days that are left', () => {
    expect(planSessions({ ...base, deadline: '2026-12-04', count: 5 }).map((s) => s.dueDate)).toEqual([
      '2026-12-02',
      '2026-12-03',
    ])
    expect(planSessions({ ...base, deadline: '2026-12-03', count: 3 })).toEqual([
      expect.objectContaining({ title: 'Final review: Bio final', dueDate: '2026-12-02' }),
    ])
    expect(planSessions({ ...base, deadline: '2026-12-02', count: 3 })).toEqual([])
  })
})
