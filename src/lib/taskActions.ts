import { completeTask, deleteTask, moveTasks, restoreTask, undoComplete } from '../db/tasks'
import type { Task } from '../db/types'
import { addDays, fromISODate, toISODate } from './dates'
import { showToast } from './toast'

/** Completes a task and offers Undo. */
export async function completeWithUndo(id: string) {
  const result = await completeTask(id)
  const message = result.next ? 'Done · next one scheduled' : 'Done'
  showToast(message, { label: 'Undo', run: () => undoComplete(result) })
}

/** Deletes a task (and its subtasks) and offers Undo. */
export async function deleteWithUndo(id: string) {
  await deleteTask(id)
  showToast('Task deleted', { label: 'Undo', run: () => restoreTask(id).then(() => undefined) })
}

/** Moves a task to tomorrow (or the day after its date, if it's already in the future) and offers Undo. */
export async function snoozeWithUndo(task: Task, today: string) {
  const from = task.dueDate && task.dueDate > today ? task.dueDate : today
  const to = toISODate(addDays(fromISODate(from), 1))
  const undo = await moveTasks([task.id], to)
  showToast(from === today ? 'Moved to tomorrow' : 'Moved a day later', { label: 'Undo', run: undo })
}
