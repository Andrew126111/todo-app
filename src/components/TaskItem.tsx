import clsx from 'clsx'
import { CalendarDays, ListChecks, Repeat, StickyNote } from 'lucide-react'
import { useState } from 'react'
import { reopenTask } from '../db/tasks'
import type { Task } from '../db/types'
import { describeRecurrence } from '../db/recurrence'
import { subtasksOf } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { PRIORITY_STYLES, colorHex } from '../lib/colors'
import { formatDueDate, formatTime } from '../lib/dates'
import { completeWithUndo } from '../lib/taskActions'
import { useToday } from '../lib/useToday'
import { Checkbox } from './Checkbox'

export interface TaskItemOptions {
  /** Hide the list chip (e.g. when already viewing that list). */
  hideList?: boolean
  /** Hide the date (e.g. on Today, where every task is today). */
  hideDate?: boolean
}

export function TaskItem({ task, hideList, hideDate }: { task: Task } & TaskItemOptions) {
  const { tasks, listsById } = useData()
  const { openTask } = useOpenTask()
  const today = useToday()
  // Shows the check right away, then completes after a beat so the motion is visible.
  const [completing, setCompleting] = useState(false)

  const done = task.status === 'done'
  const checked = done || completing
  const list = task.listId ? listsById.get(task.listId) : undefined
  const subtasks = subtasksOf(tasks, task.id)
  const subDone = subtasks.filter((s) => s.status === 'done').length
  const overdue = !done && task.dueDate !== null && task.dueDate < today

  function toggle() {
    if (done) {
      void reopenTask(task.id)
      return
    }
    if (completing) return
    setCompleting(true)
    setTimeout(() => void completeWithUndo(task.id), 350)
  }

  const meta: React.ReactNode[] = []
  if (task.dueDate && !hideDate) {
    meta.push(
      <span key="due" className={clsx('flex items-center gap-1', overdue && 'text-red-500')}>
        <CalendarDays className="size-3.5" />
        {formatDueDate(task.dueDate, today)}
        {task.dueTime && `, ${formatTime(task.dueTime)}`}
      </span>,
    )
  } else if (task.dueTime) {
    meta.push(<span key="time">{formatTime(task.dueTime)}</span>)
  }
  if (task.recurrence) {
    meta.push(
      <span key="rec" className="flex items-center gap-1" title={describeRecurrence(task.recurrence)}>
        <Repeat className="size-3.5" />
        <span className="hidden sm:inline">{describeRecurrence(task.recurrence)}</span>
      </span>,
    )
  }
  if (subtasks.length > 0) {
    meta.push(
      <span key="subs" className="flex items-center gap-1">
        <ListChecks className="size-3.5" />
        {subDone}/{subtasks.length}
      </span>,
    )
  }
  if (task.notes.trim()) {
    meta.push(<StickyNote key="notes" className="size-3.5" aria-label="Has notes" />)
  }
  for (const tag of task.tags) {
    meta.push(
      <span key={`tag-${tag}`} className="text-accent">
        #{tag}
      </span>,
    )
  }
  if (list && !hideList) {
    meta.push(
      <span key="list" className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
        {list.name}
      </span>,
    )
  }

  return (
    <li
      className={clsx(
        'group flex items-start gap-3 rounded-2xl px-3.5 py-3 transition-all duration-300',
        done
          ? 'bg-transparent'
          : 'border border-line bg-surface hover:border-faint/60 hover:shadow-sm dark:bg-surface/70 dark:backdrop-blur-sm',
        completing && 'scale-[0.99] opacity-50',
      )}
    >
      <div className="pt-px">
        <Checkbox
          checked={checked}
          onToggle={toggle}
          label={done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
        />
      </div>
      <button
        type="button"
        onClick={() => openTask(task.id)}
        className="min-w-0 flex-1 text-left"
      >
        <div className="flex items-start gap-2">
          <span
            className={clsx(
              'min-w-0 flex-1 text-[15px] leading-snug break-words',
              checked && 'text-muted line-through decoration-faint',
            )}
          >
            {task.title}
          </span>
          {task.priority < 3 && !checked && (
            <span
              className={clsx(
                'mt-px shrink-0 rounded-md px-1.5 py-px text-[11px] font-medium',
                PRIORITY_STYLES[task.priority].tag,
              )}
            >
              {PRIORITY_STYLES[task.priority].label}
            </span>
          )}
        </div>
        {meta.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {meta}
          </div>
        )}
      </button>
    </li>
  )
}

export function TaskList({ tasks, ...options }: { tasks: Task[] } & TaskItemOptions) {
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} {...options} />
      ))}
    </ul>
  )
}
