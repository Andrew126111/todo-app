import { useSyncExternalStore } from 'react'

/** Which task the "How long?" picker is open for, before a focus round starts. */
let taskId: string | null = null
const listeners = new Set<() => void>()

export function openFocusStart(id: string) {
  taskId = id
  listeners.forEach((l) => l())
}

export function closeFocusStart() {
  taskId = null
  listeners.forEach((l) => l())
}

export function useFocusStartTask(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => taskId,
  )
}
