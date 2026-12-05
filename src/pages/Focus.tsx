import clsx from 'clsx'
import { Check, CircleSlash, Play, Search, Timer } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { todayTasks } from '../db/selectors'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { addDays, formatDueDate, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { suggestFocusMinutes } from '../lib/focusLength'
import { setFocusExpanded, startFocus, useFocus } from '../lib/focusTimer'
import { rankTasks } from '../lib/priority'
import { useToday } from '../lib/useToday'

const LENGTHS = [15, 25, 45, 50, 60, 90]
/** The classic Pomodoro length. */
const POMODORO = 25
const MIN_LENGTH = 1
const MAX_LENGTH = 240

export function Focus() {
  const focus = useFocus()
  const [params] = useSearchParams()
  const forTask = params.get('for')
  return (
    <Page title="Focus" subtitle="One task, one timer.">
      {/* A new ?for= (from a task's Focus button) starts the picker fresh with that task. */}
      {focus ? <InProgress /> : <Picker key={forTask ?? ''} />}
      <History />
    </Page>
  )
}

function InProgress() {
  const focus = useFocus()!
  const { tasks } = useData()
  const task = focus.taskId ? tasks.find((t) => t.id === focus.taskId) : undefined
  return (
    <div className="mb-10 flex items-center gap-4 rounded-3xl bg-rail p-5 text-white">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-text">
        <Timer className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-rail-text">{focus.stage === 'feedback' ? 'Just finished' : focus.stage === 'break' ? 'On a break' : 'Focusing now'}</p>
        <p className="truncate font-medium">{task?.title ?? 'Free focus'}</p>
      </div>
      <button
        type="button"
        onClick={() => setFocusExpanded(true)}
        className="rounded-xl bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/15"
      >
        Open
      </button>
    </div>
  )
}

function Picker() {
  const { tasks, lists, focusSessions, postponeCounts } = useData()
  const today = useToday()
  const [params] = useSearchParams()
  const [taskId, setTaskId] = useState<string | null>(() => params.get('for'))
  const lengthRef = useRef<HTMLHeadingElement>(null)
  // Coming from a task's Focus button: the task is picked, so go straight to choosing how long.
  useEffect(() => {
    if (params.get('for')) lengthRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [params])
  const [query, setQuery] = useState('')
  const [minutes, setMinutes] = useState<number | null>(null)
  /** Typing your own length: the field's text, or null when a preset is picked. */
  const [custom, setCustom] = useState<string | null>(null)

  const open = tasks.filter((t) => t.status === 'open' && !t.deletedAt && !t.parentId)
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const ranked = rankTasks([...overdue, ...dueToday], { tasks, today, postponeCounts }).map((r) => r.task)
  const weekAhead = toISODate(addDays(fromISODate(today), 7))
  // Every open task, grouped: today first, then the next 7 days, later, and no date.
  // Long groups show their first few, with a button for the rest.
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q) return [{ label: '', tasks: open.filter((t) => t.title.toLowerCase().includes(q)) }]
    const byDate = (a: Task, b: Task) => a.dueDate!.localeCompare(b.dueDate!) || a.order - b.order
    const coming = open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= weekAhead).sort(byDate)
    const later = open.filter((t) => t.dueDate && t.dueDate > weekAhead).sort(byDate)
    const noDate = open.filter((t) => !t.dueDate).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return [
      { label: 'Today', tasks: ranked },
      { label: 'Next 7 days', tasks: coming },
      { label: 'Later', tasks: later },
      { label: 'No date', tasks: noDate },
    ].filter((g) => g.tasks.length > 0)
  }, [query, open, ranked, today, weekAhead])
  const SHOWN = 5
  const shownOf = (g: { label: string; tasks: Task[] }) =>
    !g.label || expanded.has(g.label) ? g.tasks : g.tasks.slice(0, SHOWN)
  const candidates = groups.flatMap(shownOf)

  const selected = taskId ? tasks.find((t) => t.id === taskId) : undefined
  const suggestion = suggestFocusMinutes(focusSessions, tasks, selected?.listId ?? null, lists)
  const customMinutes = custom === null ? null : Number.parseInt(custom, 10)
  const customValid = customMinutes !== null && customMinutes >= MIN_LENGTH && customMinutes <= MAX_LENGTH
  const length = custom !== null ? (customValid ? customMinutes : null) : (minutes ?? suggestion.minutes)
  const lengths = [...new Set([...LENGTHS, suggestion.minutes])].sort((a, b) => a - b)

  return (
    <div className="mb-10" data-tour="focus">
      <h2 className="mb-2.5 px-1 text-sm font-semibold">What are you working on?</h2>
      <label className="mb-2 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-accent/40 dark:bg-surface/70">
        <Search className="size-4 text-faint" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your tasks"
          aria-label="Search tasks"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
        />
      </label>
      <ul className="flex flex-col gap-1.5" role="radiogroup" aria-label="Task to focus on">
        {selected && !candidates.includes(selected) && (
          <TaskChoice task={selected} active onSelect={() => setTaskId(selected.id)} />
        )}
        {groups.map((group) => (
          <Fragment key={group.label || 'results'}>
            {group.label && (
              <li role="presentation" className="mt-1.5 px-1 text-xs text-muted first:mt-0">
                {group.label}
              </li>
            )}
            {shownOf(group).map((t) => (
              <TaskChoice key={t.id} task={t} active={t.id === taskId} onSelect={() => setTaskId(t.id)} />
            ))}
            {group.label && group.tasks.length > SHOWN && (
              <li role="presentation">
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => {
                      const next = new Set(prev)
                      if (next.has(group.label)) next.delete(group.label)
                      else next.add(group.label)
                      return next
                    })
                  }
                  className="px-1 py-1 text-xs font-medium text-accent hover:underline"
                >
                  {expanded.has(group.label) ? 'Show fewer' : `Show ${group.tasks.length - SHOWN} more`}
                </button>
              </li>
            )}
          </Fragment>
        ))}
        <li>
          <button
            type="button"
            role="radio"
            aria-checked={taskId === null}
            onClick={() => setTaskId(null)}
            className={clsx(
              'flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm',
              taskId === null ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-sunken',
            )}
          >
            <CircleSlash className="size-4" />
            No particular task
          </button>
        </li>
      </ul>
      {query && candidates.length === 0 && <p className="mt-2 px-1 text-sm text-muted">No open tasks match.</p>}

      <h2 ref={lengthRef} className="mt-7 mb-2.5 scroll-mt-24 px-1 text-sm font-semibold">
        How long?
      </h2>
      <div role="radiogroup" aria-label="Session length" className="flex flex-wrap gap-2">
        {lengths.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={custom === null && length === m}
            onClick={() => {
              setMinutes(m)
              setCustom(null)
            }}
            className={clsx(
              'relative rounded-xl px-4 py-2 text-sm tabular-nums',
              custom === null && length === m
                ? 'bg-accent font-medium text-accent-text'
                : 'bg-sunken text-muted hover:text-text',
            )}
          >
            {m} min
            {(m === suggestion.minutes || m === POMODORO) && (
              <span className="absolute -top-2 -right-1 rounded-full bg-surface px-1.5 text-[10px] font-medium whitespace-nowrap text-accent shadow-sm ring-1 ring-line">
                {m === POMODORO ? (m === suggestion.minutes ? 'Pomodoro · suggested' : 'Pomodoro') : 'Suggested'}
              </span>
            )}
          </button>
        ))}
        {custom === null ? (
          <button
            type="button"
            role="radio"
            aria-checked={false}
            onClick={() => setCustom(String(length ?? suggestion.minutes))}
            className="rounded-xl bg-sunken px-4 py-2 text-sm text-muted hover:text-text"
          >
            Custom
          </button>
        ) : (
          <label
            className={clsx(
              'flex items-center gap-1.5 rounded-xl px-3 py-1 text-sm ring-2',
              customValid ? 'bg-accent-soft ring-accent' : 'bg-sunken ring-rose-400',
            )}
          >
            <input
              type="number"
              inputMode="numeric"
              min={MIN_LENGTH}
              max={MAX_LENGTH}
              value={custom}
              autoFocus
              onFocus={(e) => e.target.select()}
              onChange={(e) => setCustom(e.target.value)}
              aria-label="Custom length in minutes"
              aria-invalid={!customValid}
              className="w-14 bg-transparent py-1 text-right font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-muted">min</span>
          </label>
        )}
      </div>
      <p className={clsx('mt-2 px-1 text-xs', custom !== null && !customValid ? 'text-rose-600 dark:text-rose-300' : 'text-muted')}>
        {custom !== null && !customValid
          ? `Pick between ${MIN_LENGTH} and ${MAX_LENGTH} minutes.`
          : `${suggestion.minutes} min suggested. ${suggestion.reason}`}
      </p>

      <button
        type="button"
        disabled={length === null}
        onClick={() => length !== null && void startFocus(taskId, length)}
        className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-base font-medium text-accent-text transition-transform active:scale-[0.99] disabled:opacity-50 sm:w-auto sm:px-8"
      >
        <Play className="size-5" />
        {length === null ? 'Start' : `Start ${length} min`}
      </button>
    </div>
  )
}

function TaskChoice({ task, active, onSelect }: { task: Task; active: boolean; onSelect: () => void }) {
  const { listsById } = useData()
  const today = useToday()
  const list = task.listId ? listsById.get(task.listId) : undefined
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={onSelect}
        className={clsx(
          'flex w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left text-[15px]',
          active ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-faint/60 dark:bg-surface/70',
        )}
      >
        <span
          className={clsx(
            'flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px]',
            active ? 'border-accent bg-accent' : 'border-faint',
          )}
        >
          {active && <Check className="size-2.5 text-accent-text" strokeWidth={4} />}
        </span>
        <span className="min-w-0 flex-1 truncate">{task.title}</span>
        {task.dueDate && task.dueDate !== today && (
          <span className={clsx('shrink-0 text-xs', task.dueDate < today ? 'text-red-500' : 'text-muted')}>
            {formatDueDate(task.dueDate, today)}
          </span>
        )}
        {task.estimateMinutes && <span className="shrink-0 text-xs text-muted">~{formatMinutes(task.estimateMinutes)}</span>}
        {list && <span className="hidden shrink-0 text-xs text-muted sm:inline">{list.name}</span>}
      </button>
    </li>
  )
}

function History() {
  const { focusSessions, tasks } = useData()
  const today = useToday()
  const ended = focusSessions.filter((s) => s.endedAt).reverse()
  const titles = new Map(tasks.map((t) => [t.id, t.title]))
  const todayMinutes = sumMinutes(ended.filter((s) => toISODate(new Date(s.startedAt)) === today))
  const weekAgo = toISODate(addDays(fromISODate(today), -6))
  const weekMinutes = sumMinutes(ended.filter((s) => toISODate(new Date(s.startedAt)) >= weekAgo))

  if (!ended.length) {
    return (
      <EmptyState icon={Timer} title="No sessions yet">
        Each session is saved here. Over time the app learns how long you focus best.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Today" value={todayMinutes ? formatMinutes(todayMinutes) : '0 min'} />
        <Stat label="Last 7 days" value={weekMinutes ? formatMinutes(weekMinutes) : '0 min'} />
      </div>
      <h2 className="mb-2.5 px-1 text-sm font-semibold">Recent sessions</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface dark:bg-surface/70">
        {ended.slice(0, 12).map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <span
              className={clsx(
                'size-2 shrink-0 rounded-full',
                s.outcome === 'completed' ? 'bg-emerald-500' : 'bg-faint',
              )}
              title={s.outcome === 'completed' ? 'Completed' : 'Ended early'}
            />
            <span className="min-w-0 flex-1 truncate">{(s.taskId && titles.get(s.taskId)) || 'Free focus'}</span>
            <span className="shrink-0 text-muted tabular-nums">
              {Math.max(1, Math.round(s.activeSeconds / 60))} / {s.plannedMinutes} min
            </span>
            <span className="hidden w-20 shrink-0 text-right text-xs text-faint sm:block">
              {new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:bg-surface/70">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 font-display text-2xl">{value}</p>
    </div>
  )
}

function sumMinutes(sessions: { activeSeconds: number }[]): number {
  return Math.round(sessions.reduce((sum, s) => sum + s.activeSeconds, 0) / 60)
}
