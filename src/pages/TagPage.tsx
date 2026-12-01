import { Hash } from 'lucide-react'
import { useParams } from 'react-router'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { TaskList } from '../components/TaskItem'
import { tagTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'

export function TagPage() {
  const { tag = '' } = useParams()
  const { tasks, loaded } = useData()
  const tagged = tagTasks(tasks, tag)

  return (
    <>
      <PageHeader title={`#${tag}`} />
      <div className="mb-4">
        <AddTask defaults={{ tags: [tag] }} placeholder={`Add a task tagged #${tag}`} />
      </div>
      <TaskList tasks={tagged} />
      {loaded && tagged.length === 0 && (
        <div className="mt-6">
          <EmptyState icon={Hash} title={`No open tasks tagged #${tag}`} />
        </div>
      )}
    </>
  )
}
