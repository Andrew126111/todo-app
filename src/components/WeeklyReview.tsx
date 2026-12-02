import clsx from 'clsx'
import { ArrowRight, Check, ChevronsRight, Sparkles, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { db } from '../db/db'
import { inboxTasks, staleTasks, subtasksOf } from '../db/selectors'
import { moveTasks } from '../db/tasks'
import type { Task, TaskEvent } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useLiveQuery } from '../hooks/useData'
import { useOpenTask } from '../hooks/useOpenTask'
import { addDays, formatDueDate, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { openDialog } from '../lib/dialogs'
import { setPrefs } from '../lib/prefs'
import { plural } from '../lib/stats'
import { deleteWithUndo } from '../lib/taskActions'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'
import { type Suggestion, type WeekStats, summarizeWeek, weekStats, weekToReview } from '../lib/weekly'
import { BarChart } from './BarChart'

type Step = 'numbers' | 'summary' | 'suggestions' | 'leftovers' | 'plan'
const STEPS: Step[] = ['numbers', 'summary', 'suggestions', 'leftovers', 'plan']
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A short walkthrough of the week: numbers, what went well and what got stuck, and next week. */
export function WeeklyReview({ onClose }: { onClose: () => void }) {
  const { tasks, focusSessions, postponeCounts } = useData()
  const today = useToday()
  const [start] = useState(() => weekToReview(today))
  const prevStart = toISODate(addDays(fromISODate(start), -7))
  const events = useWeekEvents(prevStart)

  const week = weekStats({ tasks, events, sessions: focusSessions }, start)
  const previous = weekStats({ tasks, events, sessions: focusSessions }, prevStart)
  const summary = (() => {
    const stuckTasks = tasks
      .filter((t) => t.status === 'open' && !t.deletedAt && !t.parentId && (postponeCounts.get(t.id) ?? 0) >= 3)
      .map((task) => ({
        task,
        postponed: postponeCounts.get(task.id) ?? 0,
        hasSteps: subtasksOf(tasks, task.id).length > 0,
      }))
      .sort((a, b) => b.postponed - a.postponed)
    return summarizeWeek(week, previous, {
      stuckTasks,
      staleCount: staleTasks(tasks, today).length,
      inboxCount: inboxTasks(tasks).length,
    })
  })()

  const [index, setIndex] = useState(0)
  const [decisions, setDecisions] = useState<Record<string, boolean>>({})
  const step = STEPS[index]
  const range = `${fmt(start)} – ${fmt(week.end)}`

  function finish() {
    setPrefs({ lastReviewWeek: start })
    onClose()
  }

  return (
    <div className="flex min-h-[70dvh] flex-col p-5 md:min-h-0">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{range}</p>
          <h2 className="text-xl font-semibold tracking-tight">Weekly review</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex gap-1.5" aria-hidden>
        {STEPS.map((s, i) => (
          <span key={s} className={clsx('h-1 flex-1 rounded-full', i <= index ? 'bg-accent' : 'bg-line')} />
        ))}
      </div>

      <div key={step} className="mt-5 flex-1 animate-[fade-in_200ms_ease-out]">
        {step === 'numbers' && <Numbers week={week} previous={previous} today={today} />}
        {step === 'summary' && (
          <>
            <Title title="How it went" text="Written from your own numbers." />
            <Block heading="Went well" tone="good" items={summary.wentWell} />
            {summary.stuck.length > 0 && <Block heading="Got stuck" tone="stuck" items={summary.stuck} />}
          </>
        )}
        {step === 'suggestions' && (
          <Suggestions suggestions={summary.suggestions} decisions={decisions} onDecide={setDecisions} />
        )}
        {step === 'leftovers' && <Leftovers weekEnd={week.end} nextMonday={nextMonday(start, today)} />}
        {step === 'plan' && (
          <Plan
            accepted={summary.suggestions.filter((s) => decisions[s.id])}
            onDone={finish}
          />
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => i - 1)}
          className={clsx('rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken hover:text-text', index === 0 && 'invisible')}
        >
          Back
        </button>
        {step === 'plan' ? (
          <button
            type="button"
            onClick={finish}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-text"
          >
            Finish review
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text"
          >
            Next
            <ArrowRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  )
}

function Numbers({ week, previous, today }: { week: WeekStats; previous: WeekStats; today: string }) {
  const todayIndex = today >= week.start && today <= week.end ? (fromISODate(today).getDay() + 6) % 7 : undefined
  return (
    <>
      <Title title="Your week in numbers" text="Compared with the week before." />
      <div className="grid grid-cols-2 gap-2.5">
        <Tile label="Finished" value={week.completed} before={previous.completed} />
        <Tile label="Still open" value={week.unfinished} before={previous.unfinished} lowerIsBetter />
        <Tile label="Postponed" value={week.postponed} before={previous.postponed} lowerIsBetter />
        <Tile
          label="Focus time"
          value={week.focusMinutes}
          before={previous.focusMinutes}
          format={(m) => (m ? formatMinutes(m) : '0 min')}
        />
      </div>
      <p className="mt-6 mb-2 text-xs font-medium text-muted">Finished each day</p>
      <BarChart
        label="Tasks finished each day this week"
        highlight={todayIndex}
        bars={week.byDay.map((value, i) => ({
          label: DAY_LETTERS[i],
          value,
          detail: `${DAY_NAMES[i]}: ${plural(value, 'task')} done`,
        }))}
        height={90}
      />
    </>
  )
}

function Tile({
  label,
  value,
  before,
  lowerIsBetter,
  format = String,
}: {
  label: string
  value: number
  before: number
  lowerIsBetter?: boolean
  format?: (n: number) => string
}) {
  const diff = value - before
  const better = lowerIsBetter ? diff < 0 : diff > 0
  return (
    <div className="rounded-2xl bg-sunken px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 font-display text-3xl leading-none">{format(value)}</p>
      <p className={clsx('mt-1.5 text-xs', diff === 0 ? 'text-faint' : better ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted')}>
        {diff === 0 ? 'Same as last week' : `${diff > 0 ? '+' : '−'}${format(Math.abs(diff))} vs last week`}
      </p>
    </div>
  )
}

function Block({ heading, tone, items }: { heading: string; tone: 'good' | 'stuck'; items: string[] }) {
  return (
    <section className="mb-5">
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-faint uppercase">{heading}</h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[15px] leading-snug">
            <span
              className={clsx(
                'mt-1.5 size-2 shrink-0 rounded-full',
                tone === 'good' ? 'bg-emerald-500' : 'bg-amber-500',
              )}
            />
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Suggestions({
  suggestions,
  decisions,
  onDecide,
}: {
  suggestions: Suggestion[]
  decisions: Record<string, boolean>
  onDecide: (d: Record<string, boolean>) => void
}) {
  if (!suggestions.length) {
    return (
      <>
        <Title title="Suggestions" text="Nothing to change. Keep doing what you're doing." />
        <AllClear />
      </>
    )
  }
  return (
    <>
      <Title title="For next week" text="Take the ones that make sense. Skip the rest." />
      <ul className="flex flex-col gap-2.5">
        {suggestions.map((s) => {
          const decision = decisions[s.id]
          return (
            <li
              key={s.id}
              className={clsx(
                'rounded-2xl border px-4 py-3 transition-colors',
                decision === true ? 'border-accent bg-accent-soft' : 'border-line',
                decision === false && 'opacity-50',
              )}
            >
              <p className="flex items-start gap-2 font-medium">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
                {s.text}
              </p>
              <p className="mt-1 pl-6 text-sm text-muted">{s.why}</p>
              <div className="mt-2.5 flex gap-2 pl-6">
                <DecisionButton active={decision === true} onClick={() => onDecide({ ...decisions, [s.id]: true })}>
                  <ThumbsUp className="size-3.5" /> Yes
                </DecisionButton>
                <DecisionButton active={decision === false} onClick={() => onDecide({ ...decisions, [s.id]: false })}>
                  <ThumbsDown className="size-3.5" /> Skip
                </DecisionButton>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Leftovers({ weekEnd, nextMonday }: { weekEnd: string; nextMonday: string }) {
  const { tasks } = useData()
  const today = useToday()
  const left = tasks
    .filter((t) => t.status === 'open' && !t.deletedAt && !t.parentId && t.dueDate && t.dueDate <= weekEnd)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
  const label = formatDueDate(nextMonday, today)

  if (!left.length) {
    return (
      <>
        <Title title="Leftovers" text="Nothing left over from this week." />
        <AllClear />
      </>
    )
  }
  return (
    <>
      <Title
        title="Leftovers"
        text="Push them into next week, or let them go."
        action={
          left.length > 1 && (
            <button
              type="button"
              onClick={async () => {
                const undo = await moveTasks(
                  left.map((t) => t.id),
                  nextMonday,
                )
                showToast(`Moved ${left.length} to ${label}`, { label: 'Undo', run: undo })
              }}
              className="shrink-0 rounded-md bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent"
            >
              All to {label}
            </button>
          )
        }
      />
      <ul className="divide-y divide-line">
        {left.map((t) => (
          <Leftover key={t.id} task={t} nextMonday={nextMonday} label={label} />
        ))}
      </ul>
    </>
  )
}

function Leftover({ task, nextMonday, label }: { task: Task; nextMonday: string; label: string }) {
  const today = useToday()
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-[15px]">{task.title}</p>
        <p className="text-xs text-muted">Due {formatDueDate(task.dueDate!, today)}</p>
      </div>
      <div className="flex gap-1">
        <SmallAction onClick={() => void moveTasks([task.id], nextMonday)}>
          <ChevronsRight className="size-3.5" /> {label}
        </SmallAction>
        <SmallAction danger onClick={() => void deleteWithUndo(task.id)}>
          <Trash2 className="size-3.5" /> Drop
        </SmallAction>
      </div>
    </li>
  )
}

function Plan({ accepted, onDone }: { accepted: Suggestion[]; onDone: () => void }) {
  const { openTask } = useOpenTask()
  const navigate = useNavigate()

  function run(s: Suggestion) {
    onDone()
    const action = s.action!
    if (action.kind === 'breakdown') openTask(action.taskId, { breakdown: true })
    if (action.kind === 'reviewOld') setTimeout(() => openDialog('review'), 0)
    if (action.kind === 'sortInbox') setTimeout(() => openDialog('sortInbox'), 0)
    if (action.kind === 'focus') navigate('/focus')
  }

  return (
    <div className="flex flex-col items-center py-4 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent-soft">
        <Check className="size-6 text-accent" strokeWidth={2.5} />
      </div>
      <p className="text-lg font-semibold">Week reviewed</p>
      <p className="mt-1 max-w-xs text-sm text-muted">
        {accepted.length ? 'Your plan for next week:' : 'You’re set for the week ahead.'}
      </p>
      {accepted.length > 0 && (
        <ul className="mt-4 flex w-full flex-col gap-2 text-left">
          {accepted.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-xl bg-sunken px-3.5 py-2.5 text-sm">
              <span className="min-w-0 flex-1">{s.text}</span>
              {s.action && (
                <button
                  type="button"
                  onClick={() => run(s)}
                  className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text"
                >
                  Do it now
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- pieces ----------

function Title({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {action}
    </div>
  )
}

function AllClear() {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-sunken px-4 py-3 text-sm text-muted">
      <Check className="size-4 text-accent" strokeWidth={2.5} /> All good.
    </div>
  )
}

function DecisionButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium',
        active ? 'bg-accent text-accent-text' : 'bg-sunken text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

function SmallAction({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'flex items-center gap-1 rounded-md bg-sunken px-2 py-1 text-xs',
        danger ? 'text-muted hover:text-red-500' : 'text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

/** Events from a given Monday on (enough for this week and the one before). */
function useWeekEvents(fromMonday: string): TaskEvent[] {
  const since = fromISODate(fromMonday).toISOString()
  return useLiveQuery(() => db.taskEvents.where('at').aboveOrEqual(since).toArray(), [] as TaskEvent[]).value
}

/** The Monday after the reviewed week, but never in the past. */
function nextMonday(start: string, today: string): string {
  const monday = toISODate(addDays(fromISODate(start), 7))
  return monday < today ? today : monday
}

function fmt(iso: string) {
  return fromISODate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
