import { createContext, useContext } from 'react'
import type { List, Task } from '../db/types'

export interface Data {
  tasks: Task[]
  lists: List[]
  listsById: Map<string, List>
  loaded: boolean
}

export const DataContext = createContext<Data | null>(null)

export function useData(): Data {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData must be used inside DataProvider')
  return data
}
