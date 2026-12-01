import clsx from 'clsx'
import { Check, ListTodo, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { TaskList } from '../components/TaskItem'
import { listTasks } from '../db/selectors'
import { deleteList, updateList } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { LIST_COLORS, type ListColor, colorHex } from '../lib/colors'
import { NotFound } from './NotFound'

export function ListPage() {
  const { listId = '' } = useParams()
  const { tasks, listsById, loaded } = useData()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const list = listsById.get(listId)

  if (!list) return loaded ? <NotFound /> : null
  const open = listTasks(tasks, list.id)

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
    <>
      <header className="mb-8">
        {editing ? (
          <ListEditor
            key={list.id}
            name={list.name}
            color={list.color}
            onDone={async (name, color) => {
              await updateList(list.id, { name, color })
              setEditing(false)
            }}
          />
        ) : (
          <div className="flex items-center gap-3">
            <span className="size-3.5 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
            <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">{list.name}</h1>
            <IconButton label="Edit list" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton label="Delete list" onClick={() => void remove()} danger>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        )}
      </header>

      <div className="mb-4">
        <AddTask defaults={{ listId: list.id }} placeholder={`Add to ${list.name}`} />
      </div>
      <TaskList tasks={open} hideList />
      {loaded && open.length === 0 && (
        <div className="mt-6">
          <EmptyState icon={ListTodo} title="Nothing here yet">
            Tasks you add to this list show up here.
          </EmptyState>
        </div>
      )}
    </>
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

function IconButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={clsx(
        'rounded-lg p-2 text-muted hover:bg-sunken',
        danger ? 'hover:text-red-500' : 'hover:text-text',
      )}
    >
      {children}
    </button>
  )
}
