import { type Session, type SupabaseClient, createClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { onLocalChange } from '../db/db'
import { getPrefs, setPrefs } from '../lib/prefs'
import { onTourEnd, startTour, tourActive } from '../lib/tour'
import { pendingCount, prepareForAccount, syncOnce } from './engine'
import { SupabaseRemote } from './remote'

/**
 * Background syncing with Supabase. Runs when signed in:
 * on start, after local changes (debounced), when the app comes back into view,
 * when the connection returns, and every minute.
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

export interface SyncStatus {
  /** Whether this build has Supabase settings at all. */
  configured: boolean
  email: string | null
  state: 'signed-out' | 'idle' | 'syncing' | 'offline' | 'error'
  lastSyncedAt: string | null
  pending: number
  error: string | null
  /** Opened from a password-reset email: ask for a new password. */
  recovering: boolean
}

let status: SyncStatus = {
  configured: !!supabase,
  email: null,
  state: 'signed-out',
  lastSyncedAt: null,
  pending: 0,
  error: null,
  recovering: false,
}
const listeners = new Set<() => void>()

function setStatus(changes: Partial<SyncStatus>) {
  status = { ...status, ...changes }
  listeners.forEach((l) => l())
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}

let session: Session | null = null
let running: Promise<void> | null = null
let again = false
let debounce: ReturnType<typeof setTimeout> | undefined

/** Runs a sync now (or right after the current one finishes). */
export async function syncNow(): Promise<void> {
  if (!supabase || !session) return
  if (running) {
    again = true
    return running
  }
  if (!navigator.onLine) {
    setStatus({ state: 'offline', pending: await pendingCount() })
    return
  }
  running = (async () => {
    setStatus({ state: 'syncing' })
    try {
      do {
        again = false
        await syncOnce(new SupabaseRemote(supabase))
      } while (again)
      setStatus({ state: 'idle', lastSyncedAt: new Date().toISOString(), error: null, pending: await pendingCount() })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setStatus({ state: navigator.onLine ? 'error' : 'offline', error: message, pending: await pendingCount() })
    } finally {
      running = null
    }
  })()
  return running
}

function scheduleSync(delay = 1500) {
  clearTimeout(debounce)
  debounce = setTimeout(() => void syncNow(), delay)
}

async function onSession(next: Session | null) {
  session = next
  if (!next) {
    setStatus({ email: null, state: 'signed-out', error: null })
    return
  }
  setStatus({ email: next.user.email ?? null, state: 'idle' })
  adoptName(next)
  maybeStartTour(next)
  await prepareForAccount(next.user.id)
  await syncNow()
}

/**
 * Your name lives on your account, so every device greets you the same way.
 * The account's name wins; a name set before signing in is saved to an account that has none.
 */
function adoptName(next: Session) {
  const remote = typeof next.user.user_metadata?.name === 'string' ? next.user.user_metadata.name.trim() : ''
  const local = getPrefs().name.trim()
  if (remote && remote !== local) setPrefs({ name: remote })
  else if (!remote && local) void supabase?.auth.updateUser({ data: { name: local } })
}

/**
 * The first time an account signs in, show it around. Seeing the tour on one device
 * (or before signing in) counts for every device.
 */
function maybeStartTour(next: Session) {
  const seen = next.user.user_metadata?.toured === true || getPrefs().toured
  if (!seen && !tourActive()) startTour()
  else if (!next.user.user_metadata?.toured && getPrefs().toured) void supabase?.auth.updateUser({ data: { toured: true } })
}

onTourEnd(() => {
  setPrefs({ toured: true })
  if (supabase && session) void supabase.auth.updateUser({ data: { toured: true } })
})

/** Saves the name used in greetings, on this device and (when signed in) on your account. */
export async function saveName(name: string) {
  const clean = name.trim().slice(0, 40)
  setPrefs({ name: clean })
  if (supabase && session) {
    const { error } = await supabase.auth.updateUser({ data: { name: clean } })
    if (error) throw new Error(friendlyAuthError(error.message))
  }
}

let started = false

/** Call once when the app starts. */
export function startSync() {
  if (started || !supabase) return
  started = true

  supabase.auth.onAuthStateChange((event, next) => {
    // Token refreshes don't need a full re-sync.
    // Nor do token refreshes or profile edits (like a new name).
    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
      session = next
      if (next) adoptName(next)
      return
    }
    if (event === 'PASSWORD_RECOVERY') setStatus({ recovering: true })
    // Run outside the auth callback (Supabase recommends not awaiting inside it).
    setTimeout(() => void onSession(next), 0)
  })

  onLocalChange(() => {
    if (session) scheduleSync()
  })
  window.addEventListener('online', () => void syncNow())
  window.addEventListener('offline', () => setStatus({ state: 'offline' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  setInterval(() => void syncNow(), 60_000)
}

// ---------- account actions (used by Settings) ----------

function client(): SupabaseClient {
  if (!supabase) throw new Error('Syncing is not set up for this app yet.')
  return supabase
}

export async function signIn(email: string, password: string) {
  const { error } = await client().auth.signInWithPassword({ email, password })
  if (error) throw new Error(friendlyAuthError(error.message))
}

/** Returns true if the account still needs its email confirmed before signing in. */
export async function signUp(email: string, password: string, name = ''): Promise<boolean> {
  const clean = name.trim().slice(0, 40)
  if (clean) setPrefs({ name: clean })
  const { data, error } = await client().auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
      // Saved on the account, and used in the confirmation email ("Hi Sam").
      data: clean ? { name: clean } : undefined,
    },
  })
  if (error) throw new Error(friendlyAuthError(error.message))
  return !data.session
}

/** Signs out. `forget` also removes your tasks and name from this device (they stay in your account). */
export async function signOut(forget = false) {
  await client().auth.signOut()
  if (forget) {
    const { clearThisDevice } = await import('../lib/data')
    await clearThisDevice()
    setPrefs({ name: '', foldedSections: {} })
  }
}

export async function sendPasswordReset(email: string) {
  const { error } = await client().auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + import.meta.env.BASE_URL + 'account',
  })
  if (error) throw new Error(friendlyAuthError(error.message))
}

export async function setNewPassword(password: string) {
  const { error } = await client().auth.updateUser({ password })
  if (error) throw new Error(friendlyAuthError(error.message))
  setStatus({ recovering: false })
}

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'That email and password don’t match.'
  if (/email not confirmed/i.test(message)) return 'Confirm your email first. Check your inbox for the link.'
  if (/already registered/i.test(message)) return 'That email already has an account. Sign in instead.'
  if (/password should be|weak password|password is known/i.test(message)) return 'Choose a stronger password: at least 8 characters, and not a common one.'
  if (/rate limit/i.test(message)) return 'Too many tries. Wait a minute and try again.'
  return message
}
