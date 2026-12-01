import { Archive, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { doneToday, staleTasks, todayTasks } from '../db/selectors'
import { moveTasks } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { formatShortDate, fromISODate } from '../lib/dates'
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

  async function moveOverdueToToday() {
    const undo = await moveTasks(
      overdue.map((t) => t.id),
      today,
    )
    showToast(`Moved ${overdue.length} to today`, { label: 'Undo', run: undo })
  }

  const nothingLeft = loaded && overdue.length === 0 && dueToday.length === 0
  const showWrap =
    prefs.eveningWrap &&
    hour >= prefs.eveningHour &&
    prefs.lastWrapDate !== today &&
    (done.length > 0 || overdue.length + dueToday.length > 0)

  return (
    <>
      <PageHeader
        title="Today"
        subtitle={formatShortDate(fromISODate(today))}
        action={
          <button
            type="button"
            onClick={() => openDialog(hour >= prefs.eveningHour ? 'evening' : 'morning')}
            className="flex items-center gap-1.5 rounded-lg bg-sunken px-2.5 py-1.5 text-sm text-muted hover:text-text"
          >
            {hour >= prefs.eveningHour ? <Moon className="size-4" /> : <Sun className="size-4" />}
            {hour >= prefs.eveningHour ? 'Wrap up' : 'Plan my day'}
          </button>
        }
      />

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

      <div className="mb-6">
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
        <Section title={overdue.length > 0 ? 'Today' : 'To do'} count={dueToday.length}>
          <TaskList tasks={dueToday} hideDate />
        </Section>
      )}

      {nothingLeft && (
        <div className="mb-8">
          <EmptyState icon={Sun} title={done.length > 0 ? 'All done for today' : 'Nothing planned for today'}>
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
    </>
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
    <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        {icon}
      </span>
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <div className="flex shrink-0 items-center gap-1">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md px-2 py-1 text-xs text-muted hover:bg-sunken"
          >
            Not now
          </button>
        )}
        <button
          type="button"
          onClick={onAction}
          className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-text"
        >
          {action}
        </button>
      </div>
    </div>
  )
}
