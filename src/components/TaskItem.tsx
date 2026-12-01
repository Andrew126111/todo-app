import clsx from 'clsx'
import { CalendarDays, ListChecks, Repeat, StickyNote } from 'lucide-react'
import { useState } from 'react'
import { reopenTask } from '../db/tasks'
import type { Task } from '../db/types'
import { describeRecurrence } from '../db/recurrence'
import { subtasksOf } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { colorHex } from '../lib/colors'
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
      <span key="list" className="ml-auto flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
        {list.name}
      </span>,
    )
  }

  return (
    <li
      className={clsx(
        'group flex items-start gap-3 border-b border-line py-3 transition-opacity duration-300',
        completing && 'opacity-50',
      )}
    >
      <div className="pt-px">
        <Checkbox
          checked={checked}
          priority={task.priority}
          onToggle={toggle}
          label={done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
        />
      </div>
      <button
        type="button"
        onClick={() => openTask(task.id)}
        className="min-w-0 flex-1 text-left"
      >
        <div
          className={clsx(
            'text-[15px] leading-snug break-words',
            checked && 'text-muted line-through decoration-faint',
          )}
        >
          {task.title}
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
    <ul>
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} {...options} />
      ))}
    </ul>
  )
}
