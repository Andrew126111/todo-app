import { SYNCED_TABLES, db } from '../db/db'
import { REMOTE_TABLE } from '../sync/mapping'
import { supabase } from '../sync/sync'
import { dismissFocus } from './focusTimer'
import { getPrefs } from './prefs'
import { todayISO } from './dates'

/** Downloads everything as one JSON file: tasks, lists, sections, history, focus sessions, check-ins, templates, settings. */
export async function exportAll() {
  const data: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'Doable',
    settings: getPrefs(),
  }
  for (const table of SYNCED_TABLES) {
    const rows = await db.table(table).toArray()
    // Leave out the internal sync flag.
    data[table] = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== '_pending')))
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `doable-export-${todayISO()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Removes your tasks from this device only, e.g. after signing out on a shared computer.
 * Your account keeps everything; signing in again brings it back.
 */
export async function clearThisDevice() {
  await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.deletions, db.syncMeta], async () => {
    for (const table of SYNCED_TABLES) await db.table(table).clear()
    await db.deletions.clear()
    await db.syncMeta.clear()
  })
  dismissFocus()
}

/**
 * Deletes all your data on this device and, if you're signed in, from your account
 * too (otherwise it would sync back). Settings like the theme are kept.
 */
export async function deleteAll() {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null
  if (supabase && session) {
    // Children first; the database also cascades.
    const order = ['taskEvents', 'focusSessions', 'energyCheckins', 'tasks', 'sections', 'lists', 'templates'] as const
    for (const table of order) {
      const { error } = await supabase.from(REMOTE_TABLE[table]).delete().eq('user_id', session.user.id)
      if (error) throw new Error(`Couldn't delete your synced data: ${error.message}`)
    }
  }
  await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.deletions, db.syncMeta], async () => {
    for (const table of SYNCED_TABLES) await db.table(table).clear()
    await db.deletions.clear()
    // Keep who's signed in, so the next sync doesn't treat this as a new account.
    const userId = await db.syncMeta.get('userId')
    await db.syncMeta.clear()
    if (userId) await db.syncMeta.put(userId)
  })
  dismissFocus()
}
