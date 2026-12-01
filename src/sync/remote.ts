import type { SupabaseClient } from '@supabase/supabase-js'
import type { SyncedTable } from '../db/db'
import { REMOTE_TABLE, type Row, fromRemote, toRemote } from './mapping'

/** What the sync engine needs from a server. Lets tests use an in-memory fake. */
export interface Remote {
  /** Insert or update rows (local shape). `insertOnly` skips rows that already exist. */
  upsert(table: SyncedTable, rows: Row[], options?: { insertOnly?: boolean }): Promise<void>
  delete(table: SyncedTable, ids: string[]): Promise<void>
  /** Rows changed on the server after `since` (oldest first), plus the newest change time seen. */
  pull(table: SyncedTable, since: string | null): Promise<{ rows: Row[]; latest: string | null }>
}

const PAGE = 1000

export class SupabaseRemote implements Remote {
  private client: SupabaseClient
  constructor(client: SupabaseClient) {
    this.client = client
  }

  async upsert(table: SyncedTable, rows: Row[], options: { insertOnly?: boolean } = {}) {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await this.client
        .from(REMOTE_TABLE[table])
        .upsert(rows.slice(i, i + 500).map(toRemote), {
          onConflict: 'id',
          ignoreDuplicates: options.insertOnly ?? false,
        })
      if (error) throw new Error(`Upload to ${table} failed: ${error.message}`)
    }
  }

  async delete(table: SyncedTable, ids: string[]) {
    if (!ids.length) return
    const { error } = await this.client.from(REMOTE_TABLE[table]).delete().in('id', ids)
    if (error) throw new Error(`Delete from ${table} failed: ${error.message}`)
  }

  async pull(table: SyncedTable, since: string | null) {
    const rows: Row[] = []
    let latest = since
    for (;;) {
      let query = this.client
        .from(REMOTE_TABLE[table])
        .select('*')
        .order('synced_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(PAGE)
      if (latest) query = query.gt('synced_at', latest)
      const { data, error } = await query
      if (error) throw new Error(`Download from ${table} failed: ${error.message}`)
      for (const row of data) rows.push(fromRemote(row))
      if (data.length) latest = data[data.length - 1].synced_at as string
      if (data.length < PAGE) break
    }
    return { rows, latest }
  }
}
