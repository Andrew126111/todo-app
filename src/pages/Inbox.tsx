import { ArrowDownUp, Inbox as InboxIcon, ListPlus } from 'lucide-react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { Page, SkyButton } from '../components/Page'
import { TaskList } from '../components/TaskItem'
import { inboxTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { openDialog } from '../lib/dialogs'

export function Inbox() {
  const { tasks, loaded } = useData()
  const inbox = inboxTasks(tasks)

  return (
    <Page
      title="Inbox"
      subtitle={inbox.length ? `${inbox.length} waiting for a place` : 'Everything has a place'}
      action={
        <>
          <SkyButton onClick={() => openDialog('dump')} label="Brain dump">
            <ListPlus className="size-4" />
            <span className="hidden sm:inline">Brain dump</span>
          </SkyButton>
          {inbox.length > 0 && (
            <SkyButton onClick={() => openDialog('sortInbox')} label="Sort Inbox">
              <ArrowDownUp className="size-4" />
              <span className="hidden sm:inline">Sort</span>
            </SkyButton>
          )}
        </>
      }
    >
      <div className="mb-6">
        <AddTask placeholder="Add to Inbox" />
      </div>
      <TaskList tasks={inbox} />
      {loaded && inbox.length === 0 && (
        <EmptyState icon={InboxIcon} title="Inbox zero">
          Anything without a date or list waits here until you sort it.
        </EmptyState>
      )}
    </Page>
  )
}
