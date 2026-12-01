import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  action?: { label: string; run: () => void | Promise<void> }
}

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

/** Shows a toast for 5 seconds. A new toast replaces the current one. */
export function showToast(message: string, action?: Toast['action']) {
  clearTimeout(timer)
  current = { id: nextId++, message, action }
  emit()
  timer = setTimeout(dismissToast, 5000)
}

export function dismissToast() {
  clearTimeout(timer)
  current = null
  emit()
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}
