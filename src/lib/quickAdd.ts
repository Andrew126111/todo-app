import { useSyncExternalStore } from 'react'

/** Which capture dialog is open: quick add, brain dump, or neither. */
export type CaptureMode = 'quick' | 'dump' | null

let mode: CaptureMode = null
const listeners = new Set<() => void>()

export function openCapture(next: Exclude<CaptureMode, null>) {
  mode = next
  listeners.forEach((l) => l())
}

export function closeCapture() {
  mode = null
  listeners.forEach((l) => l())
}

export function useCaptureMode(): CaptureMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => mode,
  )
}
