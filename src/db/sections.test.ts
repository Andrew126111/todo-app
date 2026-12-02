import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { activeSections, createSection, deleteSection, moveSection, renameSection } from './sections'
import { createList, createTask, deleteList } from './tasks'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const names = async (listId: string) => (await activeSections(listId)).map((s) => s.name)

describe('sections', () => {
  it('are added in order, renamed and reordered', async () => {
    const list = await createList('School', 'blue')
    const chem = await createSection(list.id, ' Chem 101 ')
    await createSection(list.id, 'History')
    await createSection(list.id, 'Calculus')
    expect(await names(list.id)).toEqual(['Chem 101', 'History', 'Calculus'])

    await renameSection(chem.id, 'Chemistry')
    await moveSection(chem.id, 1)
    expect(await names(list.id)).toEqual(['History', 'Chemistry', 'Calculus'])
    await moveSection(chem.id, 1)
    await moveSection(chem.id, 1) // already last: no change
    expect(await names(list.id)).toEqual(['History', 'Calculus', 'Chemistry'])
    await expect(createSection(list.id, '  ')).rejects.toThrow()
  })

  it('keeps tasks in the list when their section is deleted', async () => {
    const list = await createList('School', 'blue')
    const chem = await createSection(list.id, 'Chem')
    const task = await createTask({ title: 'Lab report', listId: list.id, sectionId: chem.id })
    await deleteSection(chem.id)
    expect(await names(list.id)).toEqual([])
    const after = await db.tasks.get(task.id)
    expect(after?.listId).toBe(list.id)
    expect(after?.sectionId).toBeNull()
  })

  it('go away with their list, and its tasks move to the Inbox', async () => {
    const list = await createList('School', 'blue')
    const chem = await createSection(list.id, 'Chem')
    const task = await createTask({ title: 'Lab report', listId: list.id, sectionId: chem.id })
    await deleteList(list.id)
    expect(await names(list.id)).toEqual([])
    const after = await db.tasks.get(task.id)
    expect([after?.listId, after?.sectionId]).toEqual([null, null])
  })
})
