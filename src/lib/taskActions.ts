import { completeTask, deleteTask, restoreTask, undoComplete } from '../db/tasks'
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
