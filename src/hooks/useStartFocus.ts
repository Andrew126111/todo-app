import type { Task } from '../db/types'
import { suggestFocusMinutes } from '../lib/focusLength'
import { startFocus } from '../lib/focusTimer'
import { useData } from './DataContext'

/** Starts a focus round on a task, with the length that has worked best for you. */
export function useStartFocus() {
  const { tasks, lists, focusSessions } = useData()
  return (task: Task) => {
    const { minutes } = suggestFocusMinutes(focusSessions, tasks, task.listId, lists)
    void startFocus(task.id, minutes)
  }
}
