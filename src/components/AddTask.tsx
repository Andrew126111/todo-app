import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { createTask, type NewTask } from '../db/tasks'
import { toNewTask, useParsedInput } from '../hooks/useParsedInput'
import { ParsedPreview, SmartInput } from './SmartInput'

/**
 * Inline "add a task" field. Understands plain language ("fri 6pm #school").
 * Enter adds the task and keeps the field focused, so you can add several in a row.
 * `defaults` sets the list/date for this view; anything typed overrides them.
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
  const [text, setText] = useState('')
  const [expanded, setExpanded] = useState(!collapsed)
  const inputRef = useRef<HTMLInputElement>(null)
  const parsed = useParsedInput(text)

  async function submit() {
    if (!parsed.title) return
    const task = toNewTask(parsed, defaults)
    setText('')
    await createTask(task)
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
      className={clsx('border-b border-line py-2.5', 'focus-within:border-accent')}
    >
      <div className="flex items-center gap-3">
        <Plus className="size-5 shrink-0 text-accent" />
        <SmartInput
          inputRef={inputRef}
          value={text}
          onChange={setText}
          parsed={parsed}
          placeholder={placeholder}
          autoFocus={collapsed}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setText('')
              inputRef.current?.blur()
            }
          }}
          onBlur={() => {
            if (collapsed && !text.trim()) setExpanded(false)
          }}
          className="text-[15px]"
        />
      </div>
      <ParsedPreview parsed={parsed} className="mt-2 ml-8" />
    </form>
  )
}
