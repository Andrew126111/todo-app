import { useNavigate } from 'react-router'

/**
 * Focusing on a task opens the Focus page with that task already picked,
 * so you choose how long (Pomodoro, longer, or your own) before anything starts.
 */
export function useStartFocus() {
  const navigate = useNavigate()
  return (taskId: string) => navigate(`/focus?for=${encodeURIComponent(taskId)}`)
}
