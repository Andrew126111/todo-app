import { useSyncExternalStore } from 'react'

/** App-wide dialogs that can be opened from anywhere. Only one is open at a time. */
export type DialogName =
  | 'quick'
  | 'dump'
  | 'morning'
  | 'evening'
  | 'sortInbox'
  | 'review'
  | 'weekly'
  | 'schedule'
  | 'welcome'

let current: DialogName | null = null
const listeners = new Set<() => void>()

export function openDialog(name: DialogName) {
  current = name
  listeners.forEach((l) => l())
}

export function closeDialog() {
  current = null
  listeners.forEach((l) => l())
}

export function useDialog(): DialogName | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}
