import clsx from 'clsx'
import { CalendarDays, Check, ChevronsRight, Link2, ListChecks, Repeat, StickyNote, Timer } from 'lucide-react'
import { type CSSProperties, type ReactNode, useState } from 'react'
import { reopenTask } from '../db/tasks'
import type { Task } from '../db/types'
import { describeRecurrence } from '../db/recurrence'
import { subtasksOf } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { useStartFocus } from '../hooks/useStartFocus'
import { SWIPE_THRESHOLD, useSwipe } from '../hooks/useSwipe'
import { PRIORITY_STYLES, colorHex } from '../lib/colors'
import { formatDueDate, formatTime } from '../lib/dates'
import { celebrateDone } from '../lib/doneFeedback'
import { completeWithUndo, snoozeWithUndo } from '../lib/taskActions'
import { useToday } from '../lib/useToday'
import { Checkbox } from './Checkbox'

/** How long the title stays crossed out before the row folds away, and how long the fold takes. */
const STRIKE_MS = 600
const LEAVE_MS = 300

export interface TaskItemOptions {
  /** Hide the list chip (e.g. when already viewing that list). */
  hideList?: boolean
  /** Hide the date (e.g. on Today, where every task is today). */
  hideDate?: boolean
  /** Hide the Focus button (Today uses its Up next card for that). */
  hideFocus?: boolean
}

export function TaskItem({
  task,
  hideList,
  hideDate,
  hideFocus,
  handle,
  className,
  style,
}: {
  task: Task
  /** A drag handle shown at the start of the card. */
  handle?: ReactNode
  className?: string
  style?: CSSProperties
} & TaskItemOptions) {
  const { tasks, listsById, sectionsById } = useData()
  const { openTask } = useOpenTask()
  const focusOn = useStartFocus()
  const today = useToday()
  // Completing plays out in steps: the box ticks and the title is crossed out,
  // then the row folds away, and only then is the task saved as done.
  const [phase, setPhase] = useState<'idle' | 'checked' | 'leaving'>('idle')
  const completing = phase !== 'idle'

  const done = task.status === 'done'
  const checked = done || completing
  const list = task.listId ? listsById.get(task.listId) : undefined
  const subtasks = subtasksOf(tasks, task.id)
  const subDone = subtasks.filter((s) => s.status === 'done').length
  const overdue = !done && task.dueDate !== null && task.dueDate < today

  // Phones: swipe right to complete, swipe left to move to tomorrow.
  const swipe = useSwipe({
    enabled: !done && !completing,
    onSwipeRight: () => {
      setPhase('leaving')
      celebrateDone()
      setTimeout(() => void completeWithUndo(task.id), LEAVE_MS)
    },
    onSwipeLeft: () => void snoozeWithUndo(task, today),
  })
  const reveal = Math.min(Math.abs(swipe.dx) / SWIPE_THRESHOLD, 1)

  function toggle() {
    if (done) {
      void reopenTask(task.id)
      return
    }
    if (completing) return
    setPhase('checked')
    celebrateDone()
    setTimeout(() => setPhase('leaving'), STRIKE_MS)
    setTimeout(() => void completeWithUndo(task.id), STRIKE_MS + LEAVE_MS)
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
  const blocker = task.blockedBy
    .map((id) => tasks.find((t) => t.id === id))
    .find((t) => t && t.status === 'open' && !t.deletedAt)
  if (blocker && !done) {
    meta.push(
      <span key="blocked" className="flex items-center gap-1" title={`Waiting on “${blocker.title}”`}>
        <Link2 className="size-3.5" />
        Waiting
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
        {task.sectionId && sectionsById.get(task.sectionId) && (
          <span className="text-faint">› {sectionsById.get(task.sectionId)!.name}</span>
        )}
      </span>,
    )
  }

  return (
    <li
      className={clsx(
        'grid transition-[grid-template-rows,opacity,margin] ease-in-out',
        phase === 'leaving' ? '-mb-2 grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
        className,
      )}
      style={{ ...style, transitionDuration: `${LEAVE_MS}ms` }}
      data-task-id={task.id}
    >
      {/* Folds to nothing once the task is completed. */}
      <div className={clsx('relative min-h-0', phase === 'leaving' && 'overflow-hidden')}>
        {/* Revealed behind the card while swiping. */}
        {swipe.dx !== 0 && (
          <div
            aria-hidden
            className={clsx(
              'absolute inset-0 flex items-center rounded-2xl px-5 text-sm font-medium',
              swipe.dx > 0 ? 'justify-start bg-emerald-500 text-white' : 'justify-end bg-accent text-accent-text',
            )}
            style={{ opacity: 0.35 + reveal * 0.65 }}
          >
            <span
              className="flex items-center gap-1.5 transition-transform"
              style={{ transform: `scale(${reveal >= 1 ? 1.1 : 0.9})` }}
            >
              {swipe.dx > 0 ? (
                <>
                  <Check className="size-4" strokeWidth={3} /> Done
                </>
              ) : (
                <>
                  Tomorrow <ChevronsRight className="size-4" />
                </>
              )}
            </span>
          </div>
        )}
        <div
          {...swipe.handlers}
          className={clsx(
            'group relative flex touch-pan-y items-start gap-3 rounded-2xl px-3.5 py-3 select-none md:select-auto',
            swipe.dragging ? '' : 'transition-all duration-300',
            done
              ? 'bg-transparent'
              : 'border border-line bg-surface hover:border-faint/60 hover:shadow-sm dark:bg-[#191d3a]',
          )}
          style={swipe.dx ? { transform: `translateX(${swipe.dx}px)` } : undefined}
        >
          {handle}
          <div className="pt-px">
            <Checkbox
              checked={checked}
              burst={completing}
              onToggle={toggle}
              label={done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!swipe.justSwiped.current) openTask(task.id)
            }}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-start gap-2">
              <span
                className={clsx(
                  'min-w-0 flex-1 text-[15px] leading-snug break-words',
                  checked && 'text-muted',
                )}
              >
                {/* The line sweeps across the title from left to right, on every line it wraps to. */}
                <span
                  className="box-decoration-clone bg-no-repeat transition-[background-size] duration-300 ease-out"
                  style={{
                    backgroundImage: 'linear-gradient(currentColor, currentColor)',
                    backgroundPosition: '0 55%',
                    backgroundSize: checked ? '100% 1.5px' : '0% 1.5px',
                  }}
                >
                  {task.title}
                </span>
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
          {!checked && !hideFocus && (
            <button
              type="button"
              onClick={() => {
                if (!swipe.justSwiped.current) focusOn(task.id)
              }}
              aria-label={`Focus on "${task.title}"`}
              title="Focus on this"
              className="-my-1 -mr-1.5 shrink-0 self-center rounded-xl p-2 text-faint transition-opacity hover:bg-accent-soft hover:text-accent md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
            >
              <Timer className="size-[18px]" />
            </button>
          )}
        </div>
      </div>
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
