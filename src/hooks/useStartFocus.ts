import type { Task } from '../db/types'
import { openFocusStart } from '../lib/focusStart'

/** Starting a focus round on a task first asks how long (Pomodoro, longer, or your own). */
export function useStartFocus() {
  return (task: Task) => openFocusStart(task.id)
}
