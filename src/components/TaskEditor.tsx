import clsx from 'clsx'
import {
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Clock,
  Flag,
  Gauge,
  Hash,
  Hourglass,
  Link2,
  List as ListIcon,
  Repeat,
  Rows3,
  Split,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { RECURRENCE_PRESETS, describeRecurrence, sameRecurrence } from '../db/recurrence'
import { allTags, subtasksOf } from '../db/selectors'
import { completeTask, createTask, deleteTask, reopenTask, updateTask, type TaskChanges } from '../db/tasks'
import type { Effort, Priority, Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { PRIORITY_STYLES, colorHex } from '../lib/colors'
import { addToCalendar } from '../lib/calendar'
import { addDays, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { suggestFocusMinutes } from '../lib/focusLength'
import { startFocus } from '../lib/focusTimer'
import { completeWithUndo, deleteWithUndo } from '../lib/taskActions'
import { useToday } from '../lib/useToday'
import { suggestEffort } from '../lib/energy'
import { explain } from '../lib/priority'
import { breakdownReason } from '../lib/templates'
import { useRanking } from '../hooks/useRanking'
import { PlanBackwards } from './PlanBackwards'
import { BreakDown } from './BreakDown'
import { Checkbox } from './Checkbox'
import { Sheet } from './Sheet'
import { TagInput } from './TagInput'

const ESTIMATES = [5, 10, 15, 30, 45, 60, 90, 120, 180, 240]
const EFFORTS: Effort[] = ['easy', 'medium', 'hard']

/** Opens for whichever task is in the URL (?task=id). Changes save immediately. */
export function TaskEditor() {
  const { openTaskId, closeTask, breakdown } = useOpenTask()
  const { tasks, loaded } = useData()
  const task = openTaskId ? tasks.find((t) => t.id === openTaskId && !t.deletedAt) : undefined

  // Close if the task doesn't exist (bad link) or was deleted.
  useEffect(() => {
    if (openTaskId && loaded && !task) closeTask()
  }, [openTaskId, loaded, task, closeTask])

  return (
    <Sheet open={!!task} onClose={closeTask} label="Edit task">
      {task && <EditorBody key={task.id} task={task} onClose={closeTask} startInBreakdown={breakdown} />}
    </Sheet>
  )
}

function EditorBody({
  task,
  onClose,
  startInBreakdown,
}: {
  task: Task
  onClose: () => void
  startInBreakdown: boolean
}) {
  const { tasks, lists, sections, focusSessions, postponeCounts } = useData()
  const listSections = sections.filter((sec) => sec.listId === task.listId)
  const [breakingDown, setBreakingDown] = useState(startInBreakdown && !task.parentId)
  const today = useToday()
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [showDetails, setShowDetails] = useState(
    () => !!(task.recurrence || task.tags.length || task.blockedBy.length || task.estimateMinutes || task.effort),
  )
  const subtasks = subtasksOf(tasks, task.id)
  const parent = task.parentId ? tasks.find((t) => t.id === task.parentId) : undefined
  const done = task.status === 'done'

  const save = (changes: TaskChanges) => void updateTask(task.id, changes)

  // Save typed text if the editor closes without the field losing focus (e.g. Escape).
  const draft = useRef({ title, notes })
  useEffect(() => {
    draft.current = { title, notes }
  })
  useEffect(() => {
    const id = task.id
    return () => {
      const { title, notes } = draft.current
      void updateTask(id, { ...(title.trim() && { title }), notes }).catch(() => {})
    }
  }, [task.id])

  function saveTitle() {
    if (title.trim()) save({ title })
    else setTitle(task.title)
  }

  function setRecurrence(value: string) {
    const rule = value === '' ? null : RECURRENCE_PRESETS[Number(value)]?.rule ?? task.recurrence
    // A repeating task needs a starting date.
    save({ recurrence: rule, ...(rule && !task.dueDate ? { dueDate: today } : {}) })
  }

  const presetIndex = RECURRENCE_PRESETS.findIndex((p) => sameRecurrence(p.rule, task.recurrence))
  const nudge = breakdownReason(task, postponeCounts.get(task.id) ?? 0, subtasks.length)
  const effortHint = !task.effort && !done ? suggestEffort(task.title, task.listId, tasks, lists) : null

  // Less-used fields stay folded away unless this task already uses them.
  const detailSummary = [
    task.recurrence && describeRecurrence(task.recurrence),
    task.tags.length > 0 && task.tags.map((t) => `#${t}`).join(' '),
    task.blockedBy.length > 0 && 'waiting',
    task.estimateMinutes && formatMinutes(task.estimateMinutes),
    task.effort,
  ]
    .filter(Boolean)
    .join(' · ')

  if (breakingDown) return <BreakDown task={task} onDone={() => setBreakingDown(false)} />

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start gap-3 bg-surface px-5 pt-5 pb-3">
        <div className="pt-1.5">
          <Checkbox
            checked={done}
            priority={task.priority}
            label={done ? 'Mark as not done' : 'Complete task'}
            onToggle={() => {
              if (done) void reopenTask(task.id)
              else {
                void completeWithUndo(task.id)
                if (!task.parentId) onClose()
              }
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          {parent && <p className="mb-0.5 truncate text-xs text-muted">Subtask of {parent.title}</p>}
          <textarea
            value={title}
            rows={1}
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
            aria-label="Task title"
            className="field-sizing-content w-full resize-none bg-transparent text-lg leading-snug font-semibold outline-none"
          />
        </div>
        {!done && (
          <button
            type="button"
            onClick={() => {
              const { minutes } = suggestFocusMinutes(focusSessions, tasks, task.listId, lists)
              onClose()
              void startFocus(task.id, minutes)
            }}
            className="mt-0.5 flex shrink-0 items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent hover:brightness-95"
          >
            <Timer className="size-4" />
            Focus
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex flex-col gap-1 px-5 pb-2">
        <Field icon={CalendarDays} label="Date">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={task.dueDate === today} onClick={() => save({ dueDate: today })}>
              Today
            </Chip>
            <Chip
              active={task.dueDate === toISODate(addDays(fromISODate(today), 1))}
              onClick={() => save({ dueDate: toISODate(addDays(fromISODate(today), 1)) })}
            >
              Tomorrow
            </Chip>
            <input
              type="date"
              value={task.dueDate ?? ''}
              onChange={(e) => save({ dueDate: e.target.value || null })}
              aria-label="Due date"
              className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-accent/40"
            />
            {task.dueDate && (
              <ClearButton label="Clear date" onClick={() => save({ dueDate: null, dueTime: null, recurrence: null })} />
            )}
          </div>
        </Field>

        <PlanBackwards task={task} />

        {task.dueDate && (
          <Field icon={Clock} label="Time">
            <div className="flex items-center gap-1.5">
              <input
                type="time"
                value={task.dueTime ?? ''}
                onChange={(e) => save({ dueTime: e.target.value || null })}
                aria-label="Due time"
                className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-accent/40"
              />
              {task.dueTime && <ClearButton label="Clear time" onClick={() => save({ dueTime: null })} />}
            </div>
          </Field>
        )}

        {task.dueDate && !done && (
          <button
            type="button"
            onClick={() => addToCalendar(task)}
            className="ml-[92px] flex w-fit sm:ml-[108px] items-center gap-1.5 rounded-lg py-1 text-xs font-medium text-accent hover:underline"
          >
            <CalendarPlus className="size-3.5" />
            Add to calendar for a reminder
          </button>
        )}

        {!task.parentId && (
          <Field icon={ListIcon} label="List">
            <div className="flex items-center gap-2">
              {task.listId && (
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: colorHex(lists.find((l) => l.id === task.listId)?.color ?? '') }}
                />
              )}

        {!task.parentId && listSections.length > 0 && (
          <Field icon={Rows3} label="Section">
            <Select value={task.sectionId ?? ''} onChange={(v) => save({ sectionId: v || null })} label="Section">
              <option value="">No section</option>
              {listSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
              <Select
                value={task.listId ?? ''}
                onChange={(v) => save({ listId: v || null, sectionId: null })}
                label="List"
              >
                <option value="">Inbox</option>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
        )}

        <Field icon={Flag} label="Priority">
          <div role="radiogroup" aria-label="Priority" className="flex flex-wrap gap-1.5">
            {([1, 2, 3] as Priority[]).map((p) => (
              <Chip
                key={p}
                role="radio"
                active={task.priority === p}
                onClick={() => save({ priority: p })}
              >
                <span className={clsx('size-2 rounded-full', PRIORITY_STYLES[p].fill)} />
                {PRIORITY_STYLES[p].label}
              </Chip>
            ))}
          </div>
        </Field>

        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails(!showDetails)}
          className="mt-1 flex items-center gap-2 rounded-lg py-2 text-left text-sm text-muted hover:text-accent"
        >
          <ChevronRight className={clsx('size-4 transition-transform', showDetails && 'rotate-90')} />
          {showDetails ? 'Fewer details' : 'More details'}
          {!showDetails && detailSummary && <span className="truncate text-xs text-faint">{detailSummary}</span>}
        </button>
        {showDetails && (
          <div className="flex flex-col gap-1">
            {!task.parentId && (
              <Field icon={Repeat} label="Repeat">
                <Select
                  value={task.recurrence ? (presetIndex >= 0 ? String(presetIndex) : 'custom') : ''}
                  onChange={setRecurrence}
                  label="Repeat"
                >
                  <option value="">Doesn't repeat</option>
                  {RECURRENCE_PRESETS.map((p, i) => (
                    <option key={p.label} value={i}>
                      {p.label}
                    </option>
                  ))}
                  {task.recurrence && presetIndex < 0 && (
                    <option value="custom">{describeRecurrence(task.recurrence)}</option>
                  )}
                </Select>
              </Field>
            )}
          </div>
        )}

        <Field icon={Hash} label="Tags">
          <TagInput
            tags={task.tags}
            suggestions={allTags(tasks)}
            onChange={(tags) => save({ tags })}
          />
        </Field>

        {!task.parentId && (
          <Field icon={Link2} label="Waiting on">
            <Select
              value={task.blockedBy[0] ?? ''}
              onChange={(v) => save({ blockedBy: v ? [v] : [] })}
              label="Waiting on another task"
            >
              <option value="">Nothing</option>
              {tasks
                .filter(
                  (t) =>
                    t.id !== task.id &&
                    !t.parentId &&
                    !t.deletedAt &&
                    (t.status === 'open' || task.blockedBy.includes(t.id)),
                )
                .sort((a, b) => a.title.localeCompare(b.title))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.status === 'done' ? `${t.title} (done)` : t.title}
                  </option>
                ))}
            </Select>
          </Field>
        )}

        <Field icon={Hourglass} label="Estimate">
          <Select
            value={task.estimateMinutes?.toString() ?? ''}
            onChange={(v) => save({ estimateMinutes: v ? Number(v) : null })}
            label="Time estimate"
          >
            <option value="">No estimate</option>
            {ESTIMATES.map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} hr`}
              </option>
            ))}
          </Select>
        </Field>

        <Field icon={Gauge} label="Effort">
          <div role="radiogroup" aria-label="Effort" className="flex flex-wrap gap-1.5">
            {EFFORTS.map((e) => (
              <Chip
                key={e}
                role="radio"
                active={task.effort === e}
                onClick={() => save({ effort: task.effort === e ? null : e })}
              >
                {e[0].toUpperCase() + e.slice(1)}
              </Chip>
            ))}
          </div>
          {effortHint && (
            <button
              type="button"
              onClick={() => save({ effort: effortHint.effort })}
              className="mt-1.5 text-left text-xs text-muted hover:text-accent"
            >
              Suggested: <span className="font-medium text-accent">{effortHint.effort}</span> ({effortHint.reason}). Tap to use.
            </button>
          )}
        </Field>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => save({ notes })}
          placeholder="Notes"
          aria-label="Notes"
          rows={3}
          className="field-sizing-content mt-3 min-h-20 w-full resize-none rounded-xl bg-sunken px-3 py-2.5 text-sm outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />

        {nudge && (
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-accent-soft px-3.5 py-2.5">
            <Split className="size-4 shrink-0 text-accent" />
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-medium">Want to break this down?</span> <span className="text-muted">{nudge}</span>
            </p>
            <button
              type="button"
              onClick={() => setBreakingDown(true)}
              className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text"
            >
              Break it down
            </button>
          </div>
        )}

        {!task.parentId && (
          <Subtasks parent={task} subtasks={subtasks} onBreakDown={done ? undefined : () => setBreakingDown(true)} />
        )}

        {!task.parentId && !done && <Ranking task={task} />}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-faint">
        <span className="min-w-0 flex-1">
          Created{' '}
          {new Date(task.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
        <button
          type="button"
          onClick={() => {
            onClose()
            void deleteWithUndo(task.id)
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-red-500 hover:bg-red-500/10"
        >
          <Trash2 className="size-4" />
          Delete
        </button>
      </div>
    </div>
  )
}

function Subtasks({
  parent,
  subtasks,
  onBreakDown,
}: {
  parent: Task
  subtasks: Task[]
  onBreakDown?: () => void
}) {
  const [draft, setDraft] = useState('')
  const done = subtasks.filter((s) => s.status === 'done').length

  async function add() {
    const title = draft.trim()
    if (!title) return
    setDraft('')
    await createTask({ title, parentId: parent.id, listId: parent.listId })
  }

  return (
    <section className="mt-5">
      <h3 className="mb-1 flex items-center justify-between text-[11px] font-semibold tracking-wider text-faint uppercase">
        Subtasks
        <span className="flex items-center gap-3 font-normal tracking-normal normal-case">
          {subtasks.length > 0 && (
            <span>
              {done} of {subtasks.length}
            </span>
          )}
          {onBreakDown && (
            <button
              type="button"
              onClick={onBreakDown}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-accent hover:bg-accent-soft"
            >
              <Split className="size-3.5" />
              Break it down
            </button>
          )}
        </span>
      </h3>
      <ul>
        {subtasks.map((sub) => (
          <SubtaskRow key={sub.id} sub={sub} />
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
        className="flex items-center gap-3 py-1.5"
      >
        <span className="size-4 shrink-0 rounded-full border-[1.5px] border-dashed border-faint" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a step"
          aria-label="Add subtask"
          enterKeyHint="done"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
        />
      </form>
    </section>
  )
}

function SubtaskRow({ sub }: { sub: Task }) {
  // Local text only while editing; otherwise show the saved title.
  const [draft, setDraft] = useState<string | null>(null)
  const title = draft ?? sub.title
  const done = sub.status === 'done'

  return (
    <li className="group flex items-center gap-3 py-1.5">
      <Checkbox
        small
        checked={done}
        priority={sub.priority}
        label={done ? `Mark "${sub.title}" as not done` : `Complete "${sub.title}"`}
        onToggle={() => void (done ? reopenTask(sub.id) : completeTask(sub.id))}
      />
      <input
        value={title}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft?.trim()) void updateTask(sub.id, { title: draft })
          setDraft(null)
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        aria-label="Subtask title"
        className={clsx(
          'min-w-0 flex-1 bg-transparent text-sm outline-none',
          done && 'text-muted line-through decoration-faint',
        )}
      />
      <button
        type="button"
        aria-label={`Delete subtask "${sub.title}"`}
        onClick={() => void deleteTask(sub.id)}
        className="rounded p-1 text-faint opacity-100 hover:text-red-500 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </li>
  )
}

/** "Why is this ranked here?": the factors behind the smart order. */
function Ranking({ task }: { task: Task }) {
  const ranking = useRanking()
  const { up, down } = explain(ranking.score(task))
  if (!up.length && !down.length) return null
  return (
    <details className="group mt-5 rounded-xl bg-sunken px-3.5 py-2.5 text-sm">
      <summary className="cursor-pointer list-none text-xs font-medium text-muted marker:hidden">
        Why it's ranked where it is
      </summary>
      <ul className="mt-2 flex flex-col gap-1">
        {up.map((f) => (
          <li key={f.label} className="flex gap-2">
            <span className="w-4 text-emerald-600 dark:text-emerald-400">+</span>
            {f.label}
          </li>
        ))}
        {down.map((f) => (
          <li key={f.label} className="flex gap-2 text-muted">
            <span className="w-4">−</span>
            {f.label}
          </li>
        ))}
      </ul>
    </details>
  )
}

function Field({ icon: Icon, label, children }: { icon: typeof Flag; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-3 py-1">
      <div className="flex w-20 shrink-0 items-center gap-2 text-sm text-muted sm:w-24">
        <Icon className="size-4" />
        {label}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function Chip({
  active,
  onClick,
  children,
  role,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  role?: 'radio'
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? active : undefined}
      aria-pressed={role ? undefined : active}
      onClick={onClick}
      className={clsx(
        'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm',
        active ? 'bg-accent-soft font-medium text-accent' : 'bg-sunken text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

function Select({
  value,
  onChange,
  label,
  children,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  children: ReactNode
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="max-w-full rounded-lg bg-sunken px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-accent/40"
    >
      {children}
    </select>
  )
}

function ClearButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-md p-1 text-faint hover:bg-sunken hover:text-text"
    >
      <X className="size-3.5" />
    </button>
  )
}
