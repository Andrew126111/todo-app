import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * The task open in the editor lives in the URL (?task=id), so the phone's back
 * gesture closes it and a link to a task works.
 */
export function useOpenTask() {
  const [params, setParams] = useSearchParams()
  const openTaskId = params.get('task')

  const openTask = useCallback(
    (id: string) =>
      setParams((p) => {
        p.set('task', id)
        return p
      }),
    [setParams],
  )

  const closeTask = useCallback(
    () =>
      setParams(
        (p) => {
          p.delete('task')
          return p
        },
        { replace: true },
      ),
    [setParams],
  )

  return { openTaskId, openTask, closeTask }
}
