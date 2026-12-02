import { describe, expect, it } from 'vitest'
import type { FocusSession, Task } from '../db/types'
import { DEFAULT_FOCUS_MINUTES, suggestFocusMinutes } from './focusLength'

let n = 0
function session(minutes: number, extra: Partial<FocusSession> = {}): FocusSession {
  n++
  return {
    id: `s${n}`,
    taskId: null,
    plannedMinutes: 25,
    startedAt: `2026-11-${String(n).padStart(2, '0')}T10:00:00.000Z`,
    endedAt: `2026-11-${String(n).padStart(2, '0')}T11:00:00.000Z`,
    activeSeconds: minutes * 60,
    pauses: 0,
    outcome: 'completed',
    ...extra,
  }
}

const task = (id: string, listId: string | null) => ({ id, listId }) as Task

describe('suggestFocusMinutes', () => {
  it('uses the default with too little history', () => {
    const s = suggestFocusMinutes([session(40), session(40)], [], null)
    expect(s.minutes).toBe(DEFAULT_FOCUS_MINUTES)
    expect(s.basedOn).toBe(0)
  })

  it('uses the median of completed sessions, rounded to 5', () => {
    const s = suggestFocusMinutes([session(38), session(41), session(52)], [], null)
    expect(s.minutes).toBe(40)
    expect(s.reason).toContain('3 sessions')
  })

  it('ignores sessions that ended early', () => {
    const s = suggestFocusMinutes(
      [session(30), session(30), session(30), session(5, { outcome: 'abandoned' })],
      [],
      null,
    )
    expect(s.minutes).toBe(30)
    expect(s.basedOn).toBe(3)
  })

  it('prefers sessions from the same list', () => {
    const tasks = [task('a', 'school'), task('b', 'work')]
    const sessions = [
      session(50, { taskId: 'a' }),
      session(50, { taskId: 'a' }),
      session(50, { taskId: 'a' }),
      session(20, { taskId: 'b' }),
      session(20, { taskId: 'b' }),
      session(20, { taskId: 'b' }),
      session(20, { taskId: 'b' }),
    ]
    const s = suggestFocusMinutes(sessions, tasks, 'school', [
      { id: 'school', name: 'School' } as never,
    ])
    expect(s.minutes).toBe(50)
    expect(s.reason).toContain('School')
  })

  it('adjusts for "too long" feedback and stays within limits', () => {
    const long = { feedback: { length: 'too_long' as const } }
    expect(suggestFocusMinutes([session(50, long), session(50, long), session(50, long)], [], null).minutes).toBe(40)
    expect(suggestFocusMinutes([session(200), session(200), session(200)], [], null).minutes).toBe(90)
  })
})
