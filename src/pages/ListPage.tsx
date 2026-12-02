import clsx from 'clsx'
import { Check, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { Page, SkyButton } from '../components/Page'
import { TaskList } from '../components/TaskItem'
import { listTasks } from '../db/selectors'
import { createSection } from '../db/sections'
import { deleteList, updateList } from '../db/tasks'
import type { Section, Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { LIST_COLORS, type ListColor, colorHex } from '../lib/colors'
import { usePrefs } from '../lib/prefs'
import { SectionBlock } from '../components/SectionBlock'
import { NotFound } from './NotFound'

export function ListPage() {
  const { listId = '' } = useParams()
  const { tasks, listsById, sections: allSections, loaded } = useData()
  const [prefs, setPrefs] = usePrefs()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const list = listsById.get(listId)

  if (!list) return loaded ? <NotFound /> : null
  const open = listTasks(tasks, list.id)
  const sections = allSections.filter((sec) => sec.listId === list.id)
  const bySection = new Map<string, Task[]>(sections.map((sec) => [sec.id, []]))
  const loose: Task[] = []
  for (const t of open) {
    const group = t.sectionId ? bySection.get(t.sectionId) : undefined
    if (group) group.push(t)
    else loose.push(t)
  }

  /** Jumps to a section, opening it if it's folded. */
  function jumpTo(section: Section) {
    if (prefs.foldedSections[section.id]) {
      setPrefs({ foldedSections: { ...prefs.foldedSections, [section.id]: false } })
    }
    requestAnimationFrame(() =>
      document.getElementById(`section-${section.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    )
  }

  async function remove() {
    const msg =
      open.length > 0
        ? `Delete "${list!.name}"? Its ${open.length} open ${open.length === 1 ? 'task moves' : 'tasks move'} to the Inbox.`
        : `Delete "${list!.name}"?`
    if (!window.confirm(msg)) return
    await deleteList(list!.id)
    navigate('/inbox')
  }

  return (
    <Page
      title={list.name}
      subtitle={open.length ? `${open.length} open` : 'Nothing open'}
      action={
        <>
          <span
            className="size-3.5 rounded-full ring-2 ring-white/60"
            style={{ backgroundColor: colorHex(list.color) }}
            aria-hidden
          />
          <SkyButton onClick={() => setEditing(!editing)}>
            <Pencil className="size-4" />
            <span>Edit</span>
          </SkyButton>
        </>
      }
    >
      {editing && (
        <div className="mb-6 rounded-2xl border border-line bg-surface p-4 dark:bg-surface/70">
          <ListEditor
            key={list.id}
            name={list.name}
            color={list.color}
            onDone={async (name, color) => {
              await updateList(list.id, { name, color })
              setEditing(false)
            }}
          />
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
            >
              <Trash2 className="size-4" />
              Delete list
            </button>
          </div>
        </div>
      )}

      {sections.length >= 2 && (
        <nav aria-label="Sections" className="mb-6">
          <p className="mb-2 px-1 text-xs font-medium text-muted">Jump to a section</p>
          {/* Wraps onto more lines instead of scrolling sideways, so no section is ever out of sight. */}
          <div className="flex flex-wrap gap-2">
            {sections.map((sec) => {
              const count = bySection.get(sec.id)!.length
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => jumpTo(sec)}
                  className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-sm hover:border-accent/50 dark:bg-surface/70"
                >
                  {sec.name}
                  <span className={clsx('tabular-nums', count ? 'text-accent' : 'text-faint')}>{count}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      <div className="mb-6">
        <AddTask defaults={{ listId: list.id }} placeholder={`Add to ${list.name}`} />
      </div>
      <TaskList tasks={loose} hideList />
      {loaded && open.length === 0 && sections.length === 0 && (
        <EmptyState icon={ListTodo} title="Nothing here yet">
          Add tasks above. To group them, for example one group per course, add a section below.
        </EmptyState>
      )}

      {sections.map((sec, i) => (
        <SectionBlock
          key={sec.id}
          section={sec}
          tasks={bySection.get(sec.id)!}
          first={i === 0}
          last={i === sections.length - 1}
        />
      ))}

      <NewSection listId={list.id} />
    </Page>
  )
}

function NewSection({ listId }: { listId: string }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  if (!adding) {
    return (
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3 text-sm font-medium text-muted hover:border-accent/50 hover:text-accent"
      >
        <Plus className="size-4" />
        Add a section
      </button>
    )
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        await createSection(listId, name)
        setName('')
      }}
      className="mt-4 flex items-center gap-2 rounded-2xl border border-accent bg-surface p-2 pl-4 dark:bg-surface/70"
    >
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setAdding(false)}
        placeholder="Section name, like a course"
        aria-label="New section name"
        className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-faint"
      />
      <button type="button" onClick={() => setAdding(false)} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
        Done
      </button>
      <button
        type="submit"
        disabled={!name.trim()}
        className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-text disabled:opacity-40"
      >
        Add
      </button>
    </form>
  )
}

function ListEditor({
  name: initialName,
  color: initialColor,
  onDone,
}: {
  name: string
  color: string
  onDone: (name: string, color: string) => void
}) {
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState(initialColor)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onDone(name.trim() || initialName, color)
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="List name"
          className="min-w-0 flex-1 rounded-lg bg-sunken px-3 py-1.5 text-xl font-semibold outline-none focus:ring-2 focus:ring-accent/40"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-text"
        >
          <Check className="size-4" />
          Save
        </button>
      </div>
      <div role="radiogroup" aria-label="List color" className="flex flex-wrap gap-2">
        {(Object.keys(LIST_COLORS) as ListColor[]).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            aria-label={c}
            onClick={() => setColor(c)}
            className={clsx(
              'size-7 rounded-full ring-offset-2 ring-offset-bg',
              color === c && 'ring-2 ring-text',
            )}
            style={{ backgroundColor: LIST_COLORS[c] }}
          />
        ))}
      </div>
    </form>
  )
}
