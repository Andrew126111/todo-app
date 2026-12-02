import type { FocusSession, List, Task } from '../db/types'
import { clamp, median, plural, roundTo } from './stats'

export const DEFAULT_FOCUS_MINUTES = 25
const MIN_SESSIONS = 3
const RECENT = 20

export interface FocusSuggestion {
  minutes: number
  /** Plain-language reason shown under the suggestion. */
  reason: string
  /** How many sessions it's based on (0 = the default). */
  basedOn: number
}

/**
 * Suggested focus length: the median of your recent sessions that went well,
 * nudged by "too short" / "too long" feedback. Prefers sessions from the same list.
 * Always a suggestion; you can pick any length.
 */
export function suggestFocusMinutes(
  sessions: FocusSession[],
  tasks: Task[],
  listId: string | null,
  lists: List[] = [],
): FocusSuggestion {
  const listOf = new Map(tasks.map((t) => [t.id, t.listId]))
  const good = sessions
    .filter((s) => s.endedAt && s.outcome === 'completed' && s.activeSeconds > 0)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  const length = (s: FocusSession) => {
    const minutes = s.activeSeconds / 60
    if (s.feedback?.length === 'too_short') return minutes * 1.2
    if (s.feedback?.length === 'too_long') return minutes * 0.8
    return minutes
  }

  const inList = listId ? good.filter((s) => s.taskId && listOf.get(s.taskId) === listId).slice(0, RECENT) : []
  const listName = lists.find((l) => l.id === listId)?.name

  if (inList.length >= MIN_SESSIONS) {
    return {
      minutes: pick(inList.map(length)),
      reason: `Based on your last ${plural(inList.length, 'session')} in ${listName ?? 'this list'}.`,
      basedOn: inList.length,
    }
  }
  const recent = good.slice(0, RECENT)
  if (recent.length >= MIN_SESSIONS) {
    return {
      minutes: pick(recent.map(length)),
      reason: `Based on your last ${plural(recent.length, 'session')}.`,
      basedOn: recent.length,
    }
  }
  return {
    minutes: DEFAULT_FOCUS_MINUTES,
    reason: 'A good starting length. It adapts as you finish sessions.',
    basedOn: 0,
  }
}

function pick(minutes: number[]): number {
  return clamp(roundTo(median(minutes), 5), 10, 90)
}
