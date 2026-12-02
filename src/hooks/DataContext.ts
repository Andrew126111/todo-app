import { createContext, useContext } from 'react'
import type { EnergyCheckin, FocusSession, List, Section, Task, Template } from '../db/types'

export interface Data {
  tasks: Task[]
  lists: List[]
  listsById: Map<string, List>
  /** Every list's sections, in order. */
  sections: Section[]
  sectionsById: Map<string, Section>
  /** Oldest first. */
  focusSessions: FocusSession[]
  /** Oldest first. */
  energyCheckins: EnergyCheckin[]
  templates: Template[]
  /** Task id → how many times it was moved to a later date. */
  postponeCounts: Map<string, number>
  loaded: boolean
}

export const DataContext = createContext<Data | null>(null)

export function useData(): Data {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData must be used inside DataProvider')
  return data
}
