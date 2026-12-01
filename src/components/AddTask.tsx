import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { createTask, type NewTask } from '../db/tasks'

/**
 * Inline "add a task" field. Enter adds the task and keeps the field focused,
 * so you can add several in a row. `defaults` sets the list/date for this view.
 */
export function AddTask({
  defaults,
  placeholder = 'Add a task',
  collapsed = false,
}: {
  defaults?: Omit<NewTask, 'title'>
  placeholder?: string
  /** Start as a small "+ Add task" button that expands on click. */
  collapsed?: boolean
}) {
  const [title, setTitle] = useState('')
  const [expanded, setExpanded] = useState(!collapsed)
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit() {
    const trimmed = title.trim()
    if (!trimmed) return
    setTitle('')
    await createTask({ ...defaults, title: trimmed })
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="flex items-center gap-3 py-2 text-sm text-faint hover:text-accent"
      >
        <Plus className="size-4" />
        {placeholder}
      </button>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className={clsx(
        'flex items-center gap-3 border-b border-line py-2.5',
        'focus-within:border-accent',
      )}
    >
      <Plus className="size-5 shrink-0 text-accent" />
      <input
        ref={inputRef}
        autoFocus={collapsed}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setTitle('')
            inputRef.current?.blur()
          }
        }}
        onBlur={() => {
          if (collapsed && !title.trim()) setExpanded(false)
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="done"
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
      />
    </form>
  )
}
