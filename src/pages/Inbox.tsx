import { Inbox as InboxIcon } from 'lucide-react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { TaskList } from '../components/TaskItem'
import { inboxTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'

export function Inbox() {
  const { tasks, loaded } = useData()
  const inbox = inboxTasks(tasks)

  return (
    <>
      <PageHeader title="Inbox" subtitle="New tasks land here until you give them a date or list." />
      <div className="mb-4">
        <AddTask placeholder="Add to Inbox" />
      </div>
      <TaskList tasks={inbox} />
      {loaded && inbox.length === 0 && (
        <div className="mt-6">
          <EmptyState icon={InboxIcon} title="Inbox zero">
            Anything without a date or list waits here.
          </EmptyState>
        </div>
      )}
    </>
  )
}
