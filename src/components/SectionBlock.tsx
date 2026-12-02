import clsx from 'clsx'
import { ArrowDown, ArrowUp, Check, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { deleteSection, moveSection, renameSection } from '../db/sections'
import type { Section, Task } from '../db/types'
import { usePrefs } from '../lib/prefs'
import { plural } from '../lib/stats'
import { AddTask } from './AddTask'
import { TaskList } from './TaskItem'

/** One section of a list: a heading you can fold, its tasks, and a way to add more. */
export function SectionBlock({
  section,
  tasks,
  first,
  last,
}: {
  section: Section
  tasks: Task[]
  first: boolean
  last: boolean
}) {
  const [prefs, setPrefs] = usePrefs()
  const [editing, setEditing] = useState(false)
  const folded = !!prefs.foldedSections[section.id]
  const setFolded = (value: boolean) =>
    setPrefs({ foldedSections: { ...prefs.foldedSections, [section.id]: value } })

  return (
    <section id={`section-${section.id}`} aria-label={section.name} className="mt-8 scroll-mt-6">
      <div className="mb-2 flex items-center gap-2 border-b border-line pb-2">
        <button
          type="button"
          aria-expanded={!folded}
          onClick={() => setFolded(!folded)}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg text-left"
        >
          <ChevronRight className={clsx('size-5 shrink-0 text-muted transition-transform', !folded && 'rotate-90')} />
          <h2 className="truncate text-lg font-semibold">{section.name}</h2>
          <span className="shrink-0 text-sm text-muted">
            {folded ? `${plural(tasks.length, 'task')} hidden` : tasks.length || ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          aria-expanded={editing}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-sunken hover:text-text"
        >
          <Pencil className="size-4" />
          Edit
        </button>
      </div>

      {editing && <SectionEditor section={section} first={first} last={last} onDone={() => setEditing(false)} />}

      {!folded && (
        <>
          <TaskList tasks={tasks} hideList />
          <AddTask
            key={section.id}
            collapsed
            defaults={{ listId: section.listId, sectionId: section.id }}
            placeholder={`Add to ${section.name}`}
          />
        </>
      )}
    </section>
  )
}

function SectionEditor({
  section,
  first,
  last,
  onDone,
}: {
  section: Section
  first: boolean
  last: boolean
  onDone: () => void
}) {
  const [name, setName] = useState(section.name)
  const [confirming, setConfirming] = useState(false)

  return (
    <div className="mb-3 flex flex-col gap-3 rounded-2xl bg-sunken p-3">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (name.trim()) await renameSection(section.id, name)
          onDone()
        }}
        className="flex items-center gap-2"
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Section name"
          className="min-w-0 flex-1 rounded-lg bg-surface px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-accent/40"
        />
        <button type="submit" className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-text">
          <Check className="size-4" />
          Save
        </button>
      </form>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex-1 text-muted">Delete “{section.name}”? Its tasks stay in this list.</span>
          <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-2 text-muted hover:bg-surface">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void deleteSection(section.id)}
            className="rounded-lg bg-rose-500/10 px-3 py-2 font-medium text-rose-600 dark:text-rose-300"
          >
            Delete section
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 text-sm">
          <ActionButton disabled={first} onClick={() => void moveSection(section.id, -1)}>
            <ArrowUp className="size-4" /> Move up
          </ActionButton>
          <ActionButton disabled={last} onClick={() => void moveSection(section.id, 1)}>
            <ArrowDown className="size-4" /> Move down
          </ActionButton>
          <ActionButton onClick={() => setConfirming(true)} danger>
            <Trash2 className="size-4" /> Delete
          </ActionButton>
        </div>
      )}
    </div>
  )
}

function ActionButton({
  onClick,
  disabled,
  danger,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        'flex items-center gap-1.5 rounded-lg bg-surface px-3 py-2 disabled:opacity-40',
        danger ? 'text-rose-600 dark:text-rose-300' : 'text-text',
      )}
    >
      {children}
    </button>
  )
}
