import clsx from 'clsx'
import { CalendarRange, X } from 'lucide-react'
import { useState } from 'react'
import { subtasksOf, tasksByDate } from '../db/selectors'
import { createTask, deleteTask } from '../db/tasks'
import type { Task } from '../db/types'
import { suggestTemplate } from '../lib/templates'
import { useData } from '../hooks/DataContext'
import { formatDueDate, formatMinutes } from '../lib/dates'
import { planSessions, studyDays } from '../lib/planBackwards'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'
import { dayMinutes } from '../lib/week'

const LENGTHS = [30, 45, 60, 90, 120]

/**
 * For a task with a deadline (like an exam): adds study sessions on the days before it,
 * ending with a final review the day before. Each session is its own task, so it shows up on Today.
 */
export function PlanBackwards({ task }: { task: Task }) {
  const { tasks } = useData()
  const today = useToday()
  const [open, setOpen] = useState(false)
  const days = task.dueDate ? studyDays(today, task.dueDate) : []
  const [count, setCount] = useState(() => Math.min(4, Math.max(days.length, 1)))
  const [minutes, setMinutes] = useState(60)

  if (!task.dueDate || days.length === 0 || task.status === 'done' || task.parentId) return null

  const steps = subtasksOf(tasks, task.id)
    .filter((s) => s.status === 'open')
    .map((s) => s.title)
  const planned = tasksByDate(tasks, days)
  const plan = planSessions({
    title: task.title,
    today,
    deadline: task.dueDate,
    count,
    steps,
    load: (d) => dayMinutes(planned.get(d) ?? []),
  })
  const counts = [1, 2, 3, 4, 5, 6, 7].filter((n) => n <= days.length)

  async function add() {
    const created: Task[] = []
    for (const s of plan) {
      created.push(
        await createTask({
          title: s.title,
          notes: s.notes,
          dueDate: s.dueDate,
          listId: task.listId,
          sectionId: task.sectionId ?? null,
          tags: task.tags,
          // Important, but one step below the exam itself.
          priority: Math.max(task.priority, 2) as Task['priority'],
          estimateMinutes: minutes,
        }),
      )
    }
    setOpen(false)
    showToast(`Added ${created.length} study ${created.length === 1 ? 'session' : 'sessions'}`, {
      label: 'Undo',
      run: async () => {
        for (const t of created) await deleteTask(t.id)
      },
    })
  }

  // Exams, papers and projects get a clear card; any other dated task gets a quiet link.
  const big = !!suggestTemplate(task.title) || steps.length > 0 || (task.estimateMinutes ?? 0) >= 120
  if (!open && !big) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-1 ml-[5.75rem] flex w-fit items-center gap-1.5 text-xs text-muted hover:text-accent sm:ml-[6.75rem]"
      >
        <CalendarRange className="size-3.5" />
        Plan backwards
      </button>
    )
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex w-full items-center gap-2.5 rounded-xl bg-accent-soft px-3.5 py-2.5 text-left text-sm text-accent"
      >
        <CalendarRange className="size-4 shrink-0" />
        <span className="flex-1">
          <span className="font-medium">Plan backwards</span>
          <span className="block text-xs opacity-80">Spread study sessions over the days before this.</span>
        </span>
      </button>
    )
  }

  return (
    <div className="mt-1 rounded-2xl bg-sunken p-4">
      <div className="mb-3 flex items-center gap-2">
        <CalendarRange className="size-4 text-accent" />
        <p className="flex-1 text-sm font-medium">Plan backwards</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close plan"
          className="rounded-lg p-1 text-faint hover:bg-surface hover:text-text"
        >
          <X className="size-4" />
        </button>
      </div>

      <p className="mb-1.5 text-xs text-muted">How many study sessions?</p>
      <Choices
        label="Number of sessions"
        options={counts.map((n) => [n, String(n)])}
        value={count}
        onChange={setCount}
      />
      <p className="mt-3 mb-1.5 text-xs text-muted">How long is each one?</p>
      <Choices
        label="Session length"
        options={LENGTHS.map((m) => [m, formatMinutes(m)])}
        value={minutes}
        onChange={setMinutes}
      />

      <ol className="mt-4 flex flex-col gap-1.5" aria-label="Sessions to add">
        {plan.map((s) => (
          <li key={s.dueDate} className="flex items-baseline gap-3 rounded-xl bg-surface px-3 py-2 text-sm">
            <span className="w-24 shrink-0 text-xs font-medium text-accent">{formatDueDate(s.dueDate, today)}</span>
            <span className="min-w-0 flex-1">
              {s.title}
              {s.notes && steps.length > 0 && (
                <span className="block text-xs text-muted">{s.notes.replaceAll('- ', '').split('\n').join(', ')}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {steps.length === 0 && (
        <p className="mt-2 text-xs text-muted">Tip: add steps to this task first, and they’ll be shared out between the sessions.</p>
      )}

      <button
        type="button"
        onClick={() => void add()}
        className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-medium text-accent-text"
      >
        Add {plan.length} {plan.length === 1 ? 'session' : 'sessions'}
      </button>
    </div>
  )
}

function Choices<T extends number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: [T, string][]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={clsx(
            'min-w-10 rounded-lg px-3 py-1.5 text-sm tabular-nums',
            value === v ? 'bg-accent font-medium text-accent-text' : 'bg-surface text-muted hover:text-text',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
