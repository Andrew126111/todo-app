import { type ReactNode, useMemo } from 'react'
import { DataContext } from './DataContext'
import { useLists, useTasks } from './useData'

/** Loads tasks and lists once for the whole app; every view reads from here. */
export function DataProvider({ children }: { children: ReactNode }) {
  const { tasks, loaded } = useTasks()
  const lists = useLists()
  const value = useMemo(
    () => ({ tasks, lists, listsById: new Map(lists.map((l) => [l.id, l])), loaded }),
    [tasks, lists, loaded],
  )
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
