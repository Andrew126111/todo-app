import { ArrowDownUp, Inbox as InboxIcon, ListPlus } from 'lucide-react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { TaskList } from '../components/TaskItem'
import { inboxTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { openDialog } from '../lib/dialogs'

export function Inbox() {
  const { tasks, loaded } = useData()
  const inbox = inboxTasks(tasks)

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="New tasks land here until you give them a date or list."
        action={
          inbox.length > 0 && (
            <button
              type="button"
              onClick={() => openDialog('sortInbox')}
              className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-text"
            >
              <ArrowDownUp className="size-4" />
              Sort
            </button>
          )
        }
      />
      <div className="mb-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <AddTask placeholder="Add to Inbox" />
        </div>
        <button
          type="button"
          onClick={() => openDialog('dump')}
          className="mt-1.5 flex shrink-0 items-center gap-1.5 rounded-lg bg-sunken px-2.5 py-1.5 text-sm text-muted hover:text-text"
        >
          <ListPlus className="size-4" />
          Brain dump
        </button>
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
