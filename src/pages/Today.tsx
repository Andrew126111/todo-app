import { Archive, ArrowRight, Inbox, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { Page, SkyButton } from '../components/Page'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { doneToday, inboxTasks, sortTasks, staleTasks, todayTasks, totalEstimate } from '../db/selectors'
import { moveTasks } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { formatMinutes, fromISODate } from '../lib/dates'
import { openDialog } from '../lib/dialogs'
import { usePrefs } from '../lib/prefs'
import { showToast } from '../lib/toast'
import { useHour } from '../lib/useHour'
import { useToday } from '../lib/useToday'

export function Today() {
  const today = useToday()
  const hour = useHour()
  const [prefs, setPrefs] = usePrefs()
  const { tasks, loaded } = useData()
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const done = doneToday(tasks, today)
  const stale = staleTasks(tasks, today)
  const left = overdue.length + dueToday.length
  const { minutes } = totalEstimate([...overdue, ...dueToday])
  const evening = hour >= prefs.eveningHour
  const date = fromISODate(today)

  async function moveOverdueToToday() {
    const undo = await moveTasks(
      overdue.map((t) => t.id),
      today,
    )
    showToast(`Moved ${overdue.length} to today`, { label: 'Undo', run: undo })
  }

  const nothingLeft = loaded && left === 0
  const showWrap =
    prefs.eveningWrap && evening && prefs.lastWrapDate !== today && (done.length > 0 || left > 0)

  return (
    <Page
      hero
      eyebrow={greeting(hour)}
      title={date.toLocaleDateString(undefined, { weekday: 'long' })}
      subtitle={date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
      action={
        <>
          {done.length + left > 0 && <ProgressRing done={done.length} total={done.length + left} />}
          <SkyButton onClick={() => openDialog(evening ? 'evening' : 'morning')}>
            {evening ? <Moon className="size-4" /> : <Sun className="size-4" />}
            <span className="hidden sm:inline">{evening ? 'Wrap up' : 'Plan my day'}</span>
          </SkyButton>
        </>
      }
      aside={<TodayAside />}
    >
      {showWrap && (
        <Card
          icon={<Moon className="size-4" />}
          text={
            done.length
              ? `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'} today. Wrap up and set up tomorrow?`
              : 'Wrap up your day and set up tomorrow?'
          }
          action="Wrap up"
          onAction={() => openDialog('evening')}
          onDismiss={() => setPrefs({ lastWrapDate: today })}
        />
      )}

      {stale.length > 0 && (
        <Card
          icon={<Archive className="size-4" />}
          text={`${stale.length} ${stale.length === 1 ? 'task hasn’t' : 'tasks haven’t'} been touched in 2+ weeks. Still want ${stale.length === 1 ? 'it' : 'them'}?`}
          action="Review"
          onAction={() => openDialog('review')}
        />
      )}

      <div className="mb-7">
        <AddTask defaults={{ dueDate: today }} placeholder="Add a task for today" />
      </div>

      {overdue.length > 0 && (
        <Section
          title="Overdue"
          count={overdue.length}
          tone="danger"
          action={
            <button
              type="button"
              onClick={() => void moveOverdueToToday()}
              className="text-xs font-medium text-accent hover:underline"
            >
              Move all to today
            </button>
          }
        >
          <TaskList tasks={overdue} />
        </Section>
      )}

      {dueToday.length > 0 && (
        <Section
          title={`${dueToday.length} ${dueToday.length === 1 ? 'thing' : 'things'} today`}
          action={minutes > 0 && <span className="text-xs font-normal text-muted">≈ {formatMinutes(minutes)}</span>}
        >
          <TaskList tasks={dueToday} hideDate />
        </Section>
      )}

      {nothingLeft && (
        <div className="mb-8">
          <EmptyState icon={Sun} title={done.length > 0 ? 'All done for today' : 'A clear day'}>
            {done.length > 0
              ? `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'}. Nice work.`
              : 'Add something above, or give tasks a due date of today.'}
          </EmptyState>
        </div>
      )}

      {done.length > 0 && (
        <Section title="Done today" count={done.length} collapsible defaultOpen={false}>
          <TaskList tasks={done} hideDate />
        </Section>
      )}
    </Page>
  )
}

function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 22) return 'Good evening'
  return 'Hello, night owl'
}

/** Side column: the most important task right now, and the Inbox. */
function TodayAside() {
  const { tasks } = useData()
  const today = useToday()
  const { openTask } = useOpenTask()
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const next = sortTasks([...overdue, ...dueToday])[0]
  const inbox = inboxTasks(tasks).length

  return (
    <>
      {next && (
        <div className="rounded-3xl bg-rail p-5 text-white ring-1 ring-white/5">
          <p className="text-xs text-rail-text">Up next</p>
          <p className="mt-1 mb-4 font-display text-[26px] leading-[1.1] break-words">{next.title}</p>
          <button
            type="button"
            onClick={() => openTask(next.id)}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-sm font-medium text-accent-text"
          >
            Open
            <ArrowRight className="size-4" />
          </button>
        </div>
      )}
      <div className="rounded-3xl border border-line bg-surface p-5 dark:bg-surface/70">
        <p className="flex items-center gap-2 text-xs text-muted">
          <Inbox className="size-3.5" />
          Inbox
        </p>
        {inbox > 0 ? (
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-sm">{inbox} to sort</span>
            <button
              type="button"
              onClick={() => openDialog('sortInbox')}
              className="text-sm font-medium text-accent hover:underline"
            >
              Sort →
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">All sorted.</p>
        )}
      </div>
    </>
  )
}

/** Today's progress, drawn in the sky's ink color. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 17
  const c = 2 * Math.PI * r
  const pct = total ? done / total : 0
  return (
    <div
      className="relative size-12 rounded-full bg-white/30 backdrop-blur-sm dark:bg-white/10"
      role="img"
      aria-label={`${done} of ${total} done today`}
      title={`${done} of ${total} done`}
    >
      <svg viewBox="0 0 44 44" className="size-12 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${pct * c} ${c}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">
        {done}/{total}
      </span>
    </div>
  )
}

function Card({
  icon,
  text,
  action,
  onAction,
  onDismiss,
}: {
  icon: ReactNode
  text: string
  action: string
  onAction: () => void
  onDismiss?: () => void
}) {
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-accent dark:bg-white/10">
        {icon}
      </span>
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <div className="flex shrink-0 items-center gap-1">
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-black/5">
            Not now
          </button>
        )}
        <button
          type="button"
          onClick={onAction}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text"
        >
          {action}
        </button>
      </div>
    </div>
  )
}
