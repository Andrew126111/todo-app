import { useSyncExternalStore } from 'react'

/** Small per-device settings, kept in localStorage. */
export interface Prefs {
  /** What to call you in the greeting. Synced with your account when signed in. */
  name: string
  /** Change the greeting each day, or always use "Good morning/afternoon/evening". */
  varyGreeting: boolean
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
  /** Ask 3 quick questions after a focus session. */
  focusFeedback: boolean
  /** Play a soft chime when a focus session's time is up. */
  focusSound: boolean
  /** The moving scene behind the Focus timer. */
  focusBg: FocusBackground
  /** Focus length in minutes, set by the presets on the Focus page. */
  focusMinutes: number
  /** Pomodoro-style breaks after each finished focus session. */
  breaks: boolean
  breakMinutes: number
  longBreakMinutes: number
  /** Every this many rounds, the break is a long one. */
  longBreakEvery: number
  /** How Today is ordered: by the app's ranking, or the order you dragged them into. */
  todaySort: 'smart' | 'manual'
  /** Day of the week (0 = Sunday) the weekly review is suggested. */
  reviewDay: number
  /** Monday (YYYY-MM-DD) of the last week that was reviewed. */
  lastReviewWeek: string | null
  /** When you usually do your best work, from onboarding. Refined by check-ins and focus results. */
  peakTime: PeakTime | null
  /** Hour (0-23) your day usually ends, for "how much time is left today". */
  dayEndHour: number
  /** Show patterns and suggestions on Insights. History is always kept so they can come back. */
  insights: boolean
  /** Saw (or skipped) the guided tour. */
  toured: boolean
  /** Saw (or skipped) the first-run welcome. */
  welcomed: boolean
  /** Cards you said "Not now" to, and the date you did (they come back the next day). */
  snoozed: Record<string, string>
  /** Upcoming as the week ahead, or a whole month. */
  upcomingView: 'week' | 'month'
  /** How the All tasks page groups things. */
  allGroup: 'date' | 'list'
  /** Pip, the little bird on each page. */
  pip: boolean
  /** The look of the text (see index.css). */
  font: FontStyle
  /** Bigger text and buttons everywhere. */
  largeText: boolean
  /** Sections folded shut on this device (section id → true). */
  foldedSections: Record<string, boolean>
}

export type FocusBackground = 'aurora' | 'rain' | 'sunset' | 'ocean' | 'stars' | 'none'

export type FontStyle = 'soft' | 'modern' | 'rounded' | 'classic'

export type PeakTime = 'morning' | 'afternoon' | 'evening' | 'night'

const DEFAULTS: Prefs = {
  name: '',
  varyGreeting: true,
  morningPlan: true,
  eveningWrap: true,
  energyCheckin: true,
  eveningHour: 18,
  lastPlanDate: null,
  lastWrapDate: null,
  focusFeedback: true,
  focusSound: true,
  breaks: true,
  focusMinutes: 25,
  focusBg: 'aurora',
  breakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  todaySort: 'smart',
  reviewDay: 0,
  lastReviewWeek: null,
  peakTime: null,
  dayEndHour: 22,
  insights: true,
  welcomed: false,
  toured: false,
  snoozed: {},
  foldedSections: {},
  largeText: false,
  font: 'soft',
  pip: true,
  allGroup: 'date',
  upcomingView: 'week',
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

/** Hides a suggestion card for the rest of the day. */
export function snoozeCard(key: string, today: string) {
  const snoozed = Object.fromEntries(Object.entries(getPrefs().snoozed).filter(([, date]) => date === today))
  setPrefs({ snoozed: { ...snoozed, [key]: today } })
}
