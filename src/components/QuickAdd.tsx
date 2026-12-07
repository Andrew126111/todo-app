import { CornerDownLeft, ListPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { createTask } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { toNewTask, useParsedInput } from '../hooks/useParsedInput'
import { useViewDefaults } from '../hooks/useViewDefaults'
import { closeDialog, openDialog, useDialog } from '../lib/dialogs'
import { BrainDump } from './BrainDump'
import { Sheet } from './Sheet'
import { ParsedPreview, SmartInput } from './SmartInput'

/** Global capture dialogs (quick add + brain dump), the "N" shortcut, and "/" for search. */
export function Capture() {
  const mode = useDialog()
  const navigate = useNavigate()

  // The home-screen shortcut "Add a task" opens the app with ?add=1.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('add') === '1') {
      url.searchParams.delete('add')
      window.history.replaceState(null, '', url)
      openDialog('quick')
    }
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(e.target) || document.querySelector('dialog[open]')) return
      // "/" or Cmd/Ctrl+K: search.
      if (e.key === '/' || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault()
        navigate('/search')
        return
      }
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      openDialog('quick')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <>
      <Sheet open={mode === 'quick'} onClose={closeDialog} label="Quick add" position="top">
        <QuickAddBody />
      </Sheet>
      <Sheet open={mode === 'dump'} onClose={closeDialog} label="Brain dump">
        <BrainDump onDone={closeDialog} />
      </Sheet>
    </>
  )
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function QuickAddBody() {
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const defaults = useViewDefaults()
  const parsed = useParsedInput(text, defaults.dueDate)
  const { listsById } = useData()
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit() {
    if (!parsed.title) return
    const task = toNewTask(parsed, defaults)
    setText('')
    setAdded((a) => [task.title, ...a].slice(0, 3))
    await createTask(task)
    inputRef.current?.focus()
  }

  const where = defaults.listId
    ? listsById.get(defaults.listId)?.name
    : defaults.dueDate
      ? 'Today'
      : defaults.tags?.length
        ? `#${defaults.tags[0]}`
        : 'Inbox'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="p-4"
    >
      <div className="rounded-xl bg-sunken px-3.5 py-3 focus-within:ring-2 focus-within:ring-accent/40">
        <SmartInput
          inputRef={inputRef}
          value={text}
          onChange={setText}
          parsed={parsed}
          placeholder="What do you need to do?"
          autoFocus
          className="text-base"
        />
        <ParsedPreview parsed={parsed} className="mt-2.5" />
      </div>

      <p className="mt-2.5 px-1 text-xs text-faint">
        Just type it. Dates like <Example>fri 6pm</Example> or <Example>every mon</Example> are picked up. Add{' '}
        <Example>@school</Example> for a list or <Example>!1</Example> for a must-do.
      </p>

      {added.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 px-1 text-sm text-muted" aria-live="polite">
          {added.map((title, i) => (
            <li key={`${title}-${i}`} className="truncate">
              ✓ Added “{title}”
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => openDialog('dump')}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-sunken hover:text-text"
        >
          <ListPlus className="size-4" />
          Brain dump
        </button>
        <div className="flex items-center gap-3">
          {!parsed.dueDate && !parsed.listId && (
            <span className="hidden text-xs text-faint sm:inline">Goes to {where}</span>
          )}
          <button
            type="submit"
            disabled={!parsed.title}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-text disabled:opacity-40"
          >
            Add
            <CornerDownLeft className="size-3.5" />
          </button>
        </div>
      </div>
    </form>
  )
}

function Example({ children }: { children: string }) {
  return <code className="rounded bg-sunken px-1 py-0.5 font-sans text-muted">{children}</code>
}
