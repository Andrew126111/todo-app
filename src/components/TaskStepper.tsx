import clsx from 'clsx'
import { ArrowLeft, CalendarDays, Check } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { colorHex } from '../lib/colors'
import { formatDueDate } from '../lib/dates'
import { useToday } from '../lib/useToday'

type Undo = () => Promise<unknown>

export interface StepAction {
  label: string
  /** Single keyboard key that triggers this action (desktop). */
  hotkey?: string
  icon?: ReactNode
  tone?: 'primary' | 'danger'
  /** Performs the action. May return a function that reverses it (used by "Back"). */
  run: (task: Task) => Promise<Undo | void>
}

/**
 * Goes through a fixed set of tasks one at a time (sorting the Inbox,
 * reviewing old tasks). "Back" undoes the previous choice.
 */
export function TaskStepper({
  taskIds,
  actions,
  onDateChosen,
  onListChosen,
  onFinish,
  doneTitle,
  doneText,
}: {
  /** Snapshot of which tasks to go through, taken when the stepper opens. */
  taskIds: string[]
  actions: StepAction[]
  /** Shows a "Pick date" control when given. */
  onDateChosen?: (task: Task, date: string) => Promise<Undo | void>
  /** Shows list chips when given. */
  onListChosen?: (task: Task, listId: string) => Promise<Undo | void>
  onFinish: () => void
  doneTitle: string
  doneText?: string
}) {
  const { tasks, lists, listsById } = useData()
  const today = useToday()
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<{ index: number; undo?: Undo }[]>([])
  const [busy, setBusy] = useState(false)

  // Skip tasks that were deleted or completed elsewhere since the snapshot.
  const queue = taskIds
    .map((id) => tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t)
  const current = queue[index] as Task | undefined
  const finished = index >= queue.length

  async function choose(run: () => Promise<Undo | void>) {
    if (busy || !current) return
    setBusy(true)
    try {
      const undo = (await run()) ?? undefined
      setHistory((h) => [...h, { index, undo }])
      setIndex((i) => i + 1)
    } finally {
      setBusy(false)
    }
  }

  async function back() {
    const last = history.at(-1)
    if (!last || busy) return
    setBusy(true)
    try {
      await last.undo?.()
      setHistory((h) => h.slice(0, -1))
      setIndex(last.index)
    } finally {
      setBusy(false)
    }
  }

  // Keyboard shortcuts on desktop.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (!current) return
      const action = actions.find((a) => a.hotkey === e.key.toLowerCase())
      if (action) {
        e.preventDefault()
        void choose(() => action.run(current))
      } else if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
        e.preventDefault()
        void back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (finished) {
    return (
      <div className="flex flex-col items-center px-2 py-8 text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent-soft">
          <Check className="size-6 text-accent" strokeWidth={2.5} />
        </div>
        <p className="text-lg font-semibold">{doneTitle}</p>
        {doneText && <p className="mt-1 max-w-xs text-sm text-muted">{doneText}</p>}
        <div className="mt-6 flex gap-2">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => void back()}
              className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken hover:text-text"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text"
          >
            Done
          </button>
        </div>
      </div>
    )
  }

  const task = current!
  const list = task.listId ? listsById.get(task.listId) : undefined
  const age = Math.floor((Date.parse(today) - Date.parse(task.createdAt.slice(0, 10))) / 86_400_000)

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <button
          type="button"
          onClick={() => void back()}
          disabled={history.length === 0}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-sunken disabled:invisible"
        >
          <ArrowLeft className="size-3.5" />
          Back
        </button>
        <span className="tabular-nums">
          {index + 1} of {queue.length}
        </span>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-sunken">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${(index / queue.length) * 100}%` }}
        />
      </div>

      <div key={task.id} className="mt-5 animate-[fade-in_200ms_ease-out] rounded-xl border border-line bg-bg px-4 py-4">
        <p className="text-[17px] leading-snug font-medium break-words">{task.title}</p>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          <span>Added {age <= 0 ? 'today' : age === 1 ? 'yesterday' : `${age} days ago`}</span>
          {task.dueDate && (
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {formatDueDate(task.dueDate, today)}
            </span>
          )}
          {list && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
              {list.name}
            </span>
          )}
          {task.tags.map((tag) => (
            <span key={tag} className="text-accent">
              #{tag}
            </span>
          ))}
        </div>
        {task.notes.trim() && <p className="mt-2 line-clamp-3 text-sm text-muted">{task.notes}</p>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={busy}
            onClick={() => void choose(() => a.run(task))}
            className={clsx(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-medium disabled:opacity-50',
              a.tone === 'primary' && 'bg-accent text-accent-text',
              a.tone === 'danger' && 'bg-red-500/10 text-red-600 dark:text-red-400',
              !a.tone && 'bg-sunken text-text hover:bg-line',
            )}
          >
            {a.icon}
            {a.label}
            {a.hotkey && (
              <kbd className="ml-1 hidden rounded border border-current/20 px-1 font-sans text-[10px] font-normal opacity-60 md:inline">
                {a.hotkey.toUpperCase()}
              </kbd>
            )}
          </button>
        ))}
        {onDateChosen && (
          <label className="relative flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sunken px-3 py-2.5 text-sm font-medium hover:bg-line">
            <CalendarDays className="size-4" />
            Pick date
            <input
              type="date"
              aria-label="Pick a date"
              onChange={(e) => {
                const date = e.target.value
                if (date) void choose(() => onDateChosen(task, date))
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        )}
      </div>

      {onListChosen && lists.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-muted">Or move to a list</p>
          <div className="flex flex-wrap gap-1.5">
            {lists
              .filter((l) => l.id !== task.listId)
              .map((l) => (
                <button
                  key={l.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void choose(() => onListChosen(task, l.id))}
                  className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm hover:bg-sunken"
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(l.color) }} />
                  {l.name}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
