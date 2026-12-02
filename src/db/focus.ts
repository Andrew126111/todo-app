import { monotonicNow } from '../lib/clock'
import { newId } from '../lib/id'
import { db } from './db'
import type { FocusSession, Template } from './types'

/** Focus sessions are saved when they start, so an interrupted one still counts. */
export async function startSession(taskId: string | null, plannedMinutes: number): Promise<FocusSession> {
  const session: FocusSession = {
    id: newId(),
    taskId,
    plannedMinutes,
    startedAt: monotonicNow(),
    endedAt: null,
    activeSeconds: 0,
    pauses: 0,
    outcome: null,
  }
  await db.focusSessions.add(session)
  return session
}

export async function endSession(
  id: string,
  result: Pick<FocusSession, 'activeSeconds' | 'pauses' | 'outcome'>,
): Promise<void> {
  await db.focusSessions.update(id, { ...result, endedAt: monotonicNow() })
}

export async function setSessionFeedback(id: string, feedback: NonNullable<FocusSession['feedback']>) {
  await db.focusSessions.update(id, { feedback })
}

/** Removes a session that was cancelled right away, here and on the server. */
export async function discardSession(id: string) {
  await db.transaction('rw', db.focusSessions, db.deletions, async () => {
    await db.focusSessions.delete(id)
    await db.deletions.add({ table: 'focusSessions', rowId: id })
  })
}

// ---------- breakdown templates ----------

export async function saveTemplate(name: string, steps: string[]): Promise<Template> {
  const at = monotonicNow()
  const template: Template = {
    id: newId(),
    name: name.trim(),
    steps: steps.map((s) => s.trim()).filter(Boolean),
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }
  if (!template.name) throw new Error('Template name cannot be empty')
  await db.templates.add(template)
  return template
}

export async function deleteTemplate(id: string) {
  const at = monotonicNow()
  await db.templates.update(id, { deletedAt: at, updatedAt: at })
}
