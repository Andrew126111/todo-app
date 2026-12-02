import { useSyncExternalStore } from 'react'
import { closeDialog } from './dialogs'

/**
 * The guided tour: which step is showing, or null when it's not running.
 * It starts after the first sign-in on an account, from the welcome screen, or from Settings / More.
 */

let step: number | null = null
const listeners = new Set<() => void>()
const endListeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function startTour() {
  closeDialog()
  step = 0
  emit()
}

export function goToStep(next: number) {
  step = next
  emit()
}

/** Ends the tour, whether finished or skipped. Either way it won't start again by itself. */
export function endTour() {
  if (step === null) return
  step = null
  emit()
  endListeners.forEach((l) => l())
}

export function tourActive(): boolean {
  return step !== null
}

/** Runs when the tour ends, e.g. to remember on the account that it was seen. */
export function onTourEnd(listener: () => void) {
  endListeners.add(listener)
}

export function useTourStep(): number | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => step,
  )
}
