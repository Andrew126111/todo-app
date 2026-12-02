/** Timestamps are ISO-8601 UTC strings. Calendar dates are local YYYY-MM-DD strings. */

import type { Recurrence } from './recurrence'

export type { Recurrence }

export type Priority = 1 | 2 | 3
export type Effort = 'easy' | 'medium' | 'hard'
export type TaskStatus = 'open' | 'done'

export interface Task {
  id: string
  title: string
  notes: string
  /** null = Inbox */
  listId: string | null
  /** A section inside the task's list (e.g. a course in "School"). null = not in a section. */
  sectionId?: string | null
  tags: string[]
  /** 1 = urgent, 2 = high, 3 = normal */
  priority: Priority
  dueDate: string | null
  /** HH:mm, only meaningful with dueDate */
  dueTime: string | null
  recurrence: Recurrence | null
  estimateMinutes: number | null
  effort: Effort | null
  /** set for subtasks */
  parentId: string | null
  /** ids of tasks that must be done first */
  blockedBy: string[]
  status: TaskStatus
  completedAt: string | null
  /** soft delete, so undo and history keep working */
  deletedAt: string | null
  order: number
  createdAt: string
  updatedAt: string
}

export interface List {
  id: string
  name: string
  color: string
  order: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

/** A heading inside a list that groups its tasks, e.g. one per course. */
export interface Section {
  id: string
  listId: string
  name: string
  order: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type TaskEventType =
  | 'created'
  | 'edited'
  | 'rescheduled'
  | 'postponed'
  | 'completed'
  | 'reopened'
  | 'deleted'
  | 'restored'
  /** The user looked at an old task and chose to keep it. */
  | 'reviewed'

/**
 * Append-only history of everything that happens to a task.
 * Never updated or deleted: analytics (postponements, time to complete, etc.) depend on it.
 */
export interface TaskEvent {
  id: string
  taskId: string
  type: TaskEventType
  at: string
  data?: Record<string, unknown>
}

export interface FocusSession {
  id: string
  taskId: string | null
  plannedMinutes: number
  startedAt: string
  endedAt: string | null
  activeSeconds: number
  pauses: number
  outcome: 'completed' | 'abandoned' | null
  feedback?: {
    focus?: 1 | 2 | 3 | 4 | 5
    length?: 'too_short' | 'right' | 'too_long'
    progress?: boolean
  }
}

export interface EnergyCheckin {
  id: string
  /** 1 = very low … 5 = very high */
  level: 1 | 2 | 3 | 4 | 5
  at: string
}

/** A saved list of steps for breaking a task down. */
export interface Template {
  id: string
  name: string
  steps: string[]
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
