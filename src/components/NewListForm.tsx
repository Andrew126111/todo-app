import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { createList } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { nextListColor } from '../lib/colors'

/** "+ New list" that turns into a name field. Opens the new list after creating it. */
export function NewListForm({ className }: { className?: string }) {
  const { lists } = useData()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')

  async function submit() {
    const trimmed = name.trim()
    setName('')
    setEditing(false)
    if (!trimmed) return
    const list = await createList(trimmed, nextListColor(lists.map((l) => l.color)))
    navigate(`/lists/${list.id}`)
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={clsx('flex items-center gap-2.5 text-faint hover:text-accent', className)}
      >
        <Plus className="size-4" />
        New list
      </button>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className={clsx('flex items-center gap-2.5', className)}
    >
      <Plus className="size-4 shrink-0 text-accent" />
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => void submit()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setName('')
            setEditing(false)
          }
        }}
        placeholder="List name"
        aria-label="New list name"
        enterKeyHint="done"
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
      />
    </form>
  )
}
