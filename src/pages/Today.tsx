import { Sun } from 'lucide-react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { doneToday, todayTasks } from '../db/selectors'
import { updateTask } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { formatShortDate, fromISODate } from '../lib/dates'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'

export function Today() {
  const today = useToday()
  const { tasks, loaded } = useData()
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const done = doneToday(tasks, today)

  async function moveOverdueToToday() {
    const moved = overdue.map((t) => ({ id: t.id, from: t.dueDate }))
    await Promise.all(moved.map((t) => updateTask(t.id, { dueDate: today })))
    showToast(`Moved ${moved.length} to today`, {
      label: 'Undo',
      run: async () => {
        await Promise.all(moved.map((t) => updateTask(t.id, { dueDate: t.from })))
      },
    })
  }

  const nothingLeft = loaded && overdue.length === 0 && dueToday.length === 0

  return (
    <>
      <PageHeader title="Today" subtitle={formatShortDate(fromISODate(today))} />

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
