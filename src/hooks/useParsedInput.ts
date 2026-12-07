import { useMemo } from 'react'
import type { NewTask } from '../db/tasks'
import { type ParsedTask, parseTaskInput } from '../lib/parse'
import { useToday } from '../lib/useToday'
import { useData } from './DataContext'

/**
 * Parses text against the user's lists and today's date.
 * `defaultDate` is the day being added to, so "6pm" alone lands on that day.
 */
export function useParsedInput(text: string, defaultDate?: string | null): ParsedTask {
  const { lists } = useData()
  const today = useToday()
  return useMemo(() => parseTaskInput(text, { today, lists, defaultDate }), [text, today, lists, defaultDate])
}

/**
 * Combines what the user typed with the defaults of the current view.
 * Anything typed wins over a default (typing "fri" on Today gives Friday, not today).
 */
export function toNewTask(parsed: ParsedTask, defaults: Omit<NewTask, 'title'> = {}): NewTask {
  return {
    ...defaults,
    title: parsed.title,
    dueDate: parsed.dueDate ?? defaults.dueDate ?? null,
    dueTime: parsed.dueTime ?? defaults.dueTime ?? null,
    recurrence: parsed.recurrence ?? defaults.recurrence ?? null,
    priority: parsed.priority ?? defaults.priority ?? 3,
    tags: [...new Set([...(defaults.tags ?? []), ...parsed.tags])],
    listId: parsed.listId ?? defaults.listId ?? null,
    // Typing a different @list leaves the section of the list you were in.
    sectionId: parsed.listId && parsed.listId !== defaults.listId ? null : (defaults.sectionId ?? null),
    estimateMinutes: parsed.estimateMinutes ?? defaults.estimateMinutes ?? null,
    effort: parsed.effort ?? defaults.effort ?? null,
  }
}
