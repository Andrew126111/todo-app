import { type ReactNode, useMemo } from 'react'
import { DataContext } from './DataContext'
import {
  useEnergyCheckins,
  useFocusSessions,
  useLists,
  useSections,
  usePostponeCounts,
  useTasks,
  useTemplates,
} from './useData'

/** Loads tasks and lists once for the whole app; every view reads from here. */
export function DataProvider({ children }: { children: ReactNode }) {
  const { tasks, loaded } = useTasks()
  const lists = useLists()
  const sections = useSections()
  const focusSessions = useFocusSessions()
  const energyCheckins = useEnergyCheckins()
  const templates = useTemplates()
  const postponeCounts = usePostponeCounts()
  const value = useMemo(
    () => ({
      tasks,
      lists,
      listsById: new Map(lists.map((l) => [l.id, l])),
      sections,
      sectionsById: new Map(sections.map((s) => [s.id, s])),
      focusSessions,
      energyCheckins,
      templates,
      postponeCounts,
      loaded,
    }),
    [tasks, lists, sections, focusSessions, energyCheckins, templates, postponeCounts, loaded],
  )
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
