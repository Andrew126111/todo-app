import { ArrowRight, Check, Sun, ChevronsRight, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { inboxTasks, staleTasks } from '../db/selectors'
import {
  completeTask,
  deleteTask,
  markReviewed,
  moveTasks,
  restoreTask,
  undoComplete,
  updateTask,
} from '../db/tasks'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useDateShortcuts } from '../hooks/useDateShortcuts'
import { type StepAction, TaskStepper } from './TaskStepper'

const moveTo = (date: string | null) => (task: Task) => moveTasks([task.id], date)
const moveToList = async (task: Task, listId: string) => {
  const before = task.listId
  await updateTask(task.id, { listId })
  return () => updateTask(task.id, { listId: before })
}
const remove = async (task: Task) => {
  await deleteTask(task.id)
  return () => restoreTask(task.id)
}
const complete = async (task: Task) => {
  const result = await completeTask(task.id)
  return () => undoComplete(result)
}

/** Inbox → give each task a date or list, or delete it. */
export function SortInbox({ onDone, embedded }: { onDone: () => void; embedded?: boolean }) {
  const { tasks } = useData()
  const d = useDateShortcuts()
  // Snapshot when opened so tasks don't jump around as they leave the Inbox.
  const [ids] = useState(() => inboxTasks(tasks).map((t) => t.id))

  const actions: StepAction[] = [
    { label: 'Today', hotkey: 't', icon: <Sun className="size-4" />, tone: 'primary', run: moveTo(d.today) },
    { label: 'Tomorrow', hotkey: 'm', icon: <ChevronsRight className="size-4" />, run: moveTo(d.tomorrow) },
    { label: 'Next week', hotkey: 'w', icon: <ArrowRight className="size-4" />, run: moveTo(d.nextWeek) },
    { label: 'Leave it', hotkey: 's', run: async () => undefined },
    { label: 'Delete', hotkey: 'd', icon: <Trash2 className="size-4" />, tone: 'danger', run: remove },
  ]

  return (
    <div className={embedded ? '' : 'p-5'}>
      {!embedded && <Header title="Sort your Inbox" text="Give each task a day or a list. Or let it go." />}
      <TaskStepper
        taskIds={ids}
        actions={actions}
        onDateChosen={(task, date) => moveTasks([task.id], date)}
        onListChosen={moveToList}
        onFinish={onDone}
        doneTitle="Inbox sorted"
        doneText="Everything has a place."
      />
    </div>
  )
}

/** Old, untouched tasks → keep, snooze, finish or let go. */
export function ReviewOld({ onDone }: { onDone: () => void }) {
  const { tasks } = useData()
  const d = useDateShortcuts()
  const [ids] = useState(() => staleTasks(tasks, d.today).map((t) => t.id))

  const actions: StepAction[] = [
    {
      label: 'Keep',
      hotkey: 'k',
      tone: 'primary',
      run: async (task) => {
        await markReviewed(task.id)
      },
    },
    { label: 'Next week', hotkey: 'w', icon: <ArrowRight className="size-4" />, run: moveTo(d.inAWeek) },
    { label: 'Already done', hotkey: 'c', icon: <Check className="size-4" />, run: complete },
    { label: 'Skip', hotkey: 's', run: async () => undefined },
    { label: 'Let it go', hotkey: 'd', icon: <Trash2 className="size-4" />, tone: 'danger', run: remove },
  ]

  return (
    <div className="p-5">
      <Header
        title="Still want these?"
        text="These haven't been touched in 2+ weeks. Keeping your list honest makes it easier to trust."
      />
      <TaskStepper
        taskIds={ids}
        actions={actions}
        onDateChosen={(task, date) => moveTasks([task.id], date)}
        onFinish={onDone}
        doneTitle="All reviewed"
        doneText="Your list is up to date."
      />
    </div>
  )
}

function Header({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
    </div>
  )
}
