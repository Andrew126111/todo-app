import { monotonicNow } from '../lib/clock'
import { newId } from '../lib/id'
import { db } from './db'
import type { Section } from './types'
import { updateTask } from './tasks'

/** Sections group a list's tasks under headings, e.g. one per course in "School". */

export async function createSection(listId: string, name: string): Promise<Section> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Section name cannot be empty')
  const siblings = await activeSections(listId)
  const at = monotonicNow()
  const section: Section = {
    id: newId(),
    listId,
    name: trimmed,
    order: siblings.length ? Math.max(...siblings.map((s) => s.order)) + 1 : 0,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }
  await db.sections.add(section)
  return section
}

export async function renameSection(id: string, name: string) {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Section name cannot be empty')
  await db.sections.update(id, { name: trimmed, updatedAt: monotonicNow() })
}

/** Moves a section one place up (-1) or down (+1) in its list. */
export async function moveSection(id: string, direction: -1 | 1) {
  const section = await db.sections.get(id)
  if (!section) return
  const siblings = await activeSections(section.listId)
  const index = siblings.findIndex((s) => s.id === id)
  const other = siblings[index + direction]
  if (!other) return
  const at = monotonicNow()
  await db.transaction('rw', db.sections, async () => {
    await db.sections.update(section.id, { order: other.order, updatedAt: at })
    await db.sections.update(other.id, { order: section.order, updatedAt: at })
  })
}

/** Removes a section. Its tasks stay in the list, just without a section. */
export async function deleteSection(id: string) {
  await db.transaction('rw', db.sections, db.tasks, db.taskEvents, async () => {
    const tasks = await db.tasks.filter((t) => t.sectionId === id).toArray()
    for (const t of tasks) await updateTask(t.id, { sectionId: null })
    const at = monotonicNow()
    await db.sections.update(id, { deletedAt: at, updatedAt: at })
  })
}

/** A list's sections in order (not deleted). */
export async function activeSections(listId: string): Promise<Section[]> {
  const all = await db.sections.where('listId').equals(listId).toArray()
  return all.filter((s) => !s.deletedAt).sort((a, b) => a.order - b.order)
}
