import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * The task open in the editor lives in the URL (?task=id), so the phone's back
 * gesture closes it and a link to a task works.
 */
export function useOpenTask() {
  const [params, setParams] = useSearchParams()
  const openTaskId = params.get('task')
  /** Open straight into "Break it down". */
  const breakdown = params.get('step') === 'breakdown'

  const openTask = useCallback(
    (id: string, options: { breakdown?: boolean } = {}) =>
      setParams((p) => {
        p.set('task', id)
        if (options.breakdown) p.set('step', 'breakdown')
        else p.delete('step')
        return p
      }),
    [setParams],
  )

  const closeTask = useCallback(
    () =>
      setParams(
        (p) => {
          p.delete('task')
          p.delete('step')
          return p
        },
        { replace: true },
      ),
    [setParams],
  )

  return { openTaskId, openTask, closeTask, breakdown }
}
