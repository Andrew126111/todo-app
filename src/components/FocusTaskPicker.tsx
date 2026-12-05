import clsx from 'clsx'
import { CalendarDays, Check, ChevronDown, CircleSlash, Search, Target, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { todayTasks } from '../db/selectors'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { colorHex } from '../lib/colors'
import { addDays, formatDueDate, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { rankTasks } from '../lib/priority'
import { useToday } from '../lib/useToday'
import { Sheet } from './Sheet'

/**
 * "What are you working on?" on the Focus page: a card showing the picked task,
 * which opens a searchable list of every open task, grouped by when it's due. Optional.
 */
export function FocusTaskPicker({
  value,
  onChange,
  onScene = false,
}: {
  value: string | null
  onChange: (id: string | null) => void
  /** Light text and glass, for a dark timer background. */
  onScene?: boolean
}) {
  const { tasks } = useData()
  const [open, setOpen] = useState(false)
  const task = value ? tasks.find((t) => t.id === value) : undefined

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={clsx(
            'flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors',
            onScene
              ? task
                ? 'border-white/40 bg-white/15 backdrop-blur-sm'
                : 'border-dashed border-white/35 bg-white/10 backdrop-blur-sm hover:bg-white/15'
              : task
                ? 'border-accent/40 bg-accent-soft'
                : 'border-dashed border-line bg-surface hover:border-faint dark:bg-surface/70',
          )}
        >
          <span
            className={clsx(
              'flex size-9 shrink-0 items-center justify-center rounded-full',
              onScene ? 'bg-white/20 text-white' : task ? 'bg-accent text-accent-text' : 'bg-sunken text-muted',
            )}
          >
            <Target className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            {task ? (
              <>
                <span className={clsx('block text-xs', onScene ? 'text-white/70' : 'text-muted')}>Working on</span>
                <span className="block truncate font-medium">{task.title}</span>
              </>
            ) : (
              <>
                <span className="block font-medium">Pick a task</span>
                <span className={clsx('block text-xs', onScene ? 'text-white/70' : 'text-muted')}>
                  Optional. You can just press Start.
                </span>
              </>
            )}
          </span>
          {!task && <ChevronDown className={clsx('size-4 shrink-0', onScene ? 'text-white/70' : 'text-muted')} />}
        </button>
        {task && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Clear the task"
            className={clsx(
              'absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1.5',
              onScene ? 'text-white/70 hover:bg-white/20 hover:text-white' : 'text-muted hover:bg-surface hover:text-text',
            )}
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} label="Pick a task">
        <PickerList
          value={value}
          onPick={(id) => {
            onChange(id)
            setOpen(false)
          }}
          onClose={() => setOpen(false)}
        />
      </Sheet>
    </>
  )
}

function PickerList({
  value,
  onPick,
  onClose,
}: {
  value: string | null
  onPick: (id: string | null) => void
  onClose: () => void
}) {
  const { tasks, postponeCounts } = useData()
  const today = useToday()
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  // Focus the search on computers; on phones that would cover the list with the keyboard.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) searchRef.current?.focus()
  }, [])

  const open = tasks.filter((t) => t.status === 'open' && !t.deletedAt && !t.parentId)
  const q = query.trim().toLowerCase()
  const groups: [string, Task[]][] = q
    ? [['Results', open.filter((t) => t.title.toLowerCase().includes(q))]]
    : (() => {
        const { overdue, today: dueToday } = todayTasks(tasks, today)
        const ranked = rankTasks([...overdue, ...dueToday], { tasks, today, postponeCounts }).map((r) => r.task)
        const weekAhead = toISODate(addDays(fromISODate(today), 7))
        const byDate = (a: Task, b: Task) => a.dueDate!.localeCompare(b.dueDate!) || a.order - b.order
        return [
          ['Today', ranked],
          ['Next 7 days', open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= weekAhead).sort(byDate)],
          ['Later', open.filter((t) => t.dueDate && t.dueDate > weekAhead).sort(byDate)],
          ['No date', open.filter((t) => !t.dueDate)],
        ]
      })()
  const shown = groups.filter(([, list]) => list.length > 0)

  return (
    <div className="flex max-h-[85dvh] flex-col text-left md:max-h-[75vh]">
      <div className="flex items-center gap-2 px-5 pt-5 pb-3">
        <h2 className="flex-1 font-display text-2xl">What are you working on?</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>
      <label className="mx-5 mb-3 flex items-center gap-2 rounded-xl bg-sunken px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-accent/40">
        <Search className="size-4 text-faint" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your tasks"
          aria-label="Search tasks"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
        />
      </label>

      <div role="listbox" aria-label="Tasks" className="flex-1 overflow-y-auto px-3 pb-4">
        {!q && (
          <Row active={value === null} onClick={() => onPick(null)}>
            <CircleSlash className="size-4 text-muted" />
            <span className="flex-1 text-sm text-muted">No particular task</span>
          </Row>
        )}
        {shown.map(([label, list]) => (
          <div key={label} role="group" aria-label={label}>
            <p className="sticky top-0 z-10 bg-surface px-2 pt-3 pb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
              {label} <span className="font-normal text-faint">{list.length}</span>
            </p>
            {list.map((t) => (
              <TaskRow key={t.id} task={t} today={today} active={t.id === value} onClick={() => onPick(t.id)} />
            ))}
          </div>
        ))}
        {q && shown.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">No open tasks match.</p>}
      </div>
    </div>
  )
}

function TaskRow({ task, today, active, onClick }: { task: Task; today: string; active: boolean; onClick: () => void }) {
  const { listsById, sectionsById } = useData()
  const list = task.listId ? listsById.get(task.listId) : undefined
  const section = task.sectionId ? sectionsById.get(task.sectionId) : undefined
  const overdue = !!task.dueDate && task.dueDate < today
  return (
    <Row active={active} onClick={onClick}>
      <span
        className={clsx(
          'flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
          active ? 'border-accent bg-accent' : 'border-faint',
        )}
      >
        {active && <Check className="size-3 text-accent-text" strokeWidth={3.5} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[15px]">{task.title}</span>
          {task.priority === 1 && (
            <span className="shrink-0 rounded-md bg-rose-500/10 px-1.5 py-px text-[11px] font-medium text-rose-600 dark:text-rose-300">
              Must
            </span>
          )}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          {task.dueDate && task.dueDate !== today && (
            <span className={clsx('flex items-center gap-1', overdue && 'text-red-500')}>
              <CalendarDays className="size-3" />
              {formatDueDate(task.dueDate, today)}
            </span>
          )}
          {task.estimateMinutes && <span>~{formatMinutes(task.estimateMinutes)}</span>}
          {list && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
              {list.name}
              {section && <span className="text-faint">› {section.name}</span>}
            </span>
          )}
        </span>
      </span>
    </Row>
  )
}

function Row({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={clsx(
        'flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors',
        active ? 'bg-accent-soft' : 'hover:bg-sunken',
      )}
    >
      {children}
    </button>
  )
}
