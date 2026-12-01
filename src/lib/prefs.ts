import { useSyncExternalStore } from 'react'

/** Small per-device settings, kept in localStorage. */
export interface Prefs {
  /** Show the morning plan the first time the app opens each day. */
  morningPlan: boolean
  /** Show the "wrap up your day" card in the evening. */
  eveningWrap: boolean
  /** Ask how your energy is during the morning plan. */
  energyCheckin: boolean
  /** Hour (0-23) when the evening wrap-up card appears. */
  eveningHour: number
  /** Last local date (YYYY-MM-DD) the morning plan was finished or skipped. */
  lastPlanDate: string | null
  /** Last local date the evening wrap-up was finished or dismissed. */
  lastWrapDate: string | null
}

const DEFAULTS: Prefs = {
  morningPlan: true,
  eveningWrap: true,
  energyCheckin: true,
  eveningHour: 18,
  lastPlanDate: null,
  lastWrapDate: null,
}

const KEY = 'prefs'
const listeners = new Set<() => void>()
let cache: Prefs | null = null

function read(): Prefs {
  if (cache) return cache
  try {
    cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache!
}

export function getPrefs(): Prefs {
  return read()
}

export function setPrefs(changes: Partial<Prefs>) {
  cache = { ...read(), ...changes }
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // Storage unavailable: keep the change for this session only.
  }
  listeners.forEach((l) => l())
}

export function usePrefs(): [Prefs, (changes: Partial<Prefs>) => void] {
  const prefs = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
  )
  return [prefs, setPrefs]
}
