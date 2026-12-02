import clsx from 'clsx'
import { GripVertical } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Task } from '../db/types'
import { type TaskItemOptions, TaskItem } from './TaskItem'

/**
 * A task list you can reorder: drag the grip (mouse or touch), or focus it and use
 * the up/down arrow keys. Reports the new position; the caller saves it.
 */
export function SortableTaskList({
  tasks,
  onMove,
  ...options
}: {
  tasks: Task[]
  /** The task's new index in `tasks`. */
  onMove: (taskId: string, toIndex: number) => void
} & TaskItemOptions) {
  const listRef = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<{ id: string; startY: number; dy: number; to: number } | null>(null)

  function targetIndex(pointerY: number, id: string): number {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [])]
    let index = 0
    for (const el of items) {
      if (el.dataset.taskId === id) continue
      const rect = el.getBoundingClientRect()
      if (pointerY > rect.top + rect.height / 2) index++
    }
    return index
  }

  return (
    <ul ref={listRef} className="flex flex-col gap-2">
      {tasks.map((task, i) => {
        const dragging = drag?.id === task.id
        const from = drag ? tasks.findIndex((t) => t.id === drag.id) : -1
        const moving = !!drag && drag.to !== from
        // Line showing where the dragged task will land.
        const rest = drag ? tasks.filter((t) => t.id !== drag.id) : []
        const lineBefore = moving && rest[drag!.to]?.id === task.id
        const lineAfter = moving && drag!.to >= rest.length && i === tasks.length - 1
        return (
          <TaskItem
            key={task.id}
            task={task}
            {...options}
            className={clsx(
              dragging && 'z-10 opacity-90 shadow-xl',
              lineBefore && 'before:absolute before:inset-x-2 before:-top-[5px] before:h-0.5 before:rounded-full before:bg-accent',
              lineAfter && 'after:absolute after:inset-x-2 after:-bottom-[5px] after:h-0.5 after:rounded-full after:bg-accent',
            )}
            style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
            handle={
              <button
                type="button"
                aria-label={`Reorder “${task.title}”. Use the up and down arrow keys.`}
                title="Drag to reorder"
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId)
                  } catch {
                    // Synthetic pointers can't be captured; dragging still works while over the handle.
                  }
                  setDrag({ id: task.id, startY: e.clientY, dy: 0, to: i })
                }}
                onPointerMove={(e) => {
                  if (!drag || drag.id !== task.id) return
                  setDrag({ ...drag, dy: e.clientY - drag.startY, to: targetIndex(e.clientY, task.id) })
                }}
                onPointerUp={() => {
                  if (drag && drag.id === task.id && drag.to !== i) onMove(task.id, drag.to)
                  setDrag(null)
                }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && i > 0) {
                    e.preventDefault()
                    onMove(task.id, i - 1)
                  }
                  if (e.key === 'ArrowDown' && i < tasks.length - 1) {
                    e.preventDefault()
                    onMove(task.id, i + 1)
                  }
                }}
                className="-my-1 -ml-2 flex shrink-0 cursor-grab touch-none items-center self-stretch rounded-md px-0.5 text-faint hover:text-muted active:cursor-grabbing md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              >
                <GripVertical className="size-4" />
              </button>
            }
          />
        )
      })}
    </ul>
  )
}
