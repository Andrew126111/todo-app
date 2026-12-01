import { AddTask } from '../components/AddTask'
import { PageHeader } from '../components/PageHeader'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { tasksByDate } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { addDays, formatShortDate, fromISODate, toISODate } from '../lib/dates'
import { useToday } from '../lib/useToday'

export function Upcoming() {
  const today = useToday()
  const { tasks } = useData()
  const dates = Array.from({ length: 7 }, (_, i) => toISODate(addDays(fromISODate(today), i)))
  const groups = tasksByDate(tasks, dates)

  return (
    <>
      <PageHeader title="Upcoming" subtitle="The next 7 days." />
      {dates.map((date, i) => {
        const day = fromISODate(date)
        const name =
          i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : day.toLocaleDateString(undefined, { weekday: 'long' })
        const dayTasks = groups.get(date) ?? []
        return (
          <Section
            key={date}
            title={
              <>
                {name} <span className="ml-1 font-normal text-faint">{formatShortDate(day)}</span>
              </>
            }
          >
            <TaskList tasks={dayTasks} hideDate />
            <AddTask collapsed defaults={{ dueDate: date }} />
          </Section>
        )
      })}
    </>
  )
}
