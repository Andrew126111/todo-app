import { useEffect, useSyncExternalStore } from 'react'
import { currentHour } from './clockHour'

/**
 * The look follows the sky: the header and accent color change with the time of day,
 * and after dark the app switches to the "Aurora" night theme.
 */
export type ThemePreference = 'sky' | 'system' | 'light' | 'dark'
export type Phase = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night'

const STORAGE_KEY = 'theme'
const listeners = new Set<() => void>()

/** Which part of the day an hour belongs to. */
export function phaseForHour(hour: number): Phase {
  if (hour >= 5 && hour < 10) return 'morning'
  if (hour >= 10 && hour < 14) return 'midday'
  if (hour >= 14 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 20) return 'evening'
  return 'night'
}

/**
 * The phase actually shown, given the user's preference.
 * "Light" never goes to night colors; "dark" is always night (Aurora).
 */
export function effectivePhase(pref: ThemePreference, hour: number, systemDark: boolean): Phase {
  const real = phaseForHour(hour)
  if (pref === 'dark') return 'night'
  if (pref === 'system' && systemDark) return 'night'
  if (pref === 'light' || pref === 'system') return real === 'night' ? 'evening' : real
  return real
}

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value === 'sky' || value === 'system' || value === 'light' || value === 'dark') return value
  } catch {
    // Storage unavailable (private mode): fall back to the default.
  }
  return 'sky'
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

function apply() {
  const phase = effectivePhase(readPreference(), currentHour(), systemDark())
  const root = document.documentElement
  root.dataset.phase = phase
  root.classList.toggle('dark', phase === 'night')
  // Tint the phone's status bar / browser bar to match the sky.
  const sky = getComputedStyle(root).getPropertyValue('--sky-top').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sky)
  listeners.forEach((l) => l())
}

export function setThemePreference(pref: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    // The change still applies for this session.
  }
  apply()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const readPhase = () => (document.documentElement.dataset.phase as Phase | undefined) ?? 'midday'

/** Current preference and phase. Re-checks the time every minute and follows OS changes. */
export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'sky' as const)
  const phase = useSyncExternalStore(subscribe, readPhase, () => 'midday' as const)
  return { preference, phase, setPreference: setThemePreference }
}

/** Mount once (in the layout) to keep the phase in step with the clock. */
export function useThemeClock() {
  useEffect(() => {
    apply()
    const timer = setInterval(apply, 60_000)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    document.addEventListener('visibilitychange', apply)
    // Smooth color transitions only after the first paint.
    const raf = requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'))
    return () => {
      clearInterval(timer)
      mq.removeEventListener('change', apply)
      document.removeEventListener('visibilitychange', apply)
      cancelAnimationFrame(raf)
    }
  }, [])
}
