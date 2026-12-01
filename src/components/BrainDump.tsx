import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createTask, deleteTask, type NewTask } from '../db/tasks'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { toNewTask } from '../hooks/useParsedInput'
import { useViewDefaults } from '../hooks/useViewDefaults'
import { splitLines } from '../lib/brainDump'
import { parseTaskInput } from '../lib/parse'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'
import { ParsedPreview } from './SmartInput'

/**
 * Type or paste a bunch of things at once; every line becomes a task.
 * Lines can use the same shortcuts as quick add ("fri", "#tag", "@list").
 */
export function BrainDump({
  onDone,
  embedded = false,
  defaults: defaultsOverride,
}: {
  onDone: () => void
  /** Overrides the current screen's defaults (e.g. {} to send everything to the Inbox). */
  defaults?: Omit<NewTask, 'title'>
  /** Inside another screen (the morning plan): no header, and stays open after adding. */
  embedded?: boolean
}) {
  const [text, setText] = useState('')
  const [addedCount, setAddedCount] = useState(0)
  const { lists } = useData()
  const today = useToday()
  const viewDefaults = useViewDefaults()
  const defaults = defaultsOverride ?? viewDefaults

  const items = useMemo(
    () =>
      splitLines(text)
        .map((line) => parseTaskInput(line, { today, lists }))
        .filter((p) => p.title),
    [text, today, lists],
  )

  async function addAll() {
    const created: Task[] = []
    for (const parsed of items) created.push(await createTask(toNewTask(parsed, defaults)))
    if (embedded) {
      setText('')
      setAddedCount((n) => n + created.length)
    } else {
      onDone()
    }
    showToast(`Added ${created.length} ${created.length === 1 ? 'task' : 'tasks'}`, {
      label: 'Undo',
      run: async () => {
        for (const t of created) await deleteTask(t.id)
      },
    })
  }

  return (
    <div className={embedded ? 'flex flex-col' : 'flex flex-col p-5'}>
      {!embedded && (
      <div className="mb-1 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Brain dump</h2>
          <p className="text-sm text-muted">Get it all out of your head. One task per line.</p>
        </div>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>
      )}

      <textarea
        autoFocus
        data-autofocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && items.length) {
            e.preventDefault()
            void addAll()
          }
        }}
        placeholder={'email professor about extension\nbuy groceries tomorrow\nrenew passport #errands\ncall dentist fri'}
        aria-label="Tasks, one per line"
        rows={embedded ? 4 : 7}
        className="mt-3 w-full resize-y rounded-xl bg-sunken px-3.5 py-3 text-[15px] leading-relaxed outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
      />

      {items.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-faint uppercase">
            Preview
          </h3>
          <ul className="max-h-60 divide-y divide-line overflow-y-auto">
            {items.map((p, i) => (
              <li key={i} className="py-2">
                <div className="text-sm">{p.title}</div>
                <ParsedPreview parsed={p} className="mt-1" />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-xs text-faint">
          {embedded && addedCount > 0 ? (
            `✓ Added ${addedCount} ${addedCount === 1 ? 'task' : 'tasks'}`
          ) : (
            <>
              <kbd className="font-sans">⌘/Ctrl + Enter</kbd> to add
            </>
          )}
        </span>
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => void addAll()}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text disabled:opacity-40"
        >
          {items.length === 0 ? 'Add tasks' : `Add ${items.length} ${items.length === 1 ? 'task' : 'tasks'}`}
        </button>
      </div>
    </div>
  )
}
