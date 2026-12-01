import clsx from 'clsx'
import { CalendarDays, Clock, Flag, Gauge, Hash, Hourglass, Repeat } from 'lucide-react'
import { type ReactNode, type Ref, useRef } from 'react'
import { describeRecurrence } from '../db/recurrence'
import { useData } from '../hooks/DataContext'
import { PRIORITY_STYLES, colorHex } from '../lib/colors'
import { formatDueDate, formatTime } from '../lib/dates'
import type { ParsedTask, TokenKind } from '../lib/parse'
import { useToday } from '../lib/useToday'

const TOKEN_STYLES: Record<TokenKind, string> = {
  date: 'bg-accent/20',
  time: 'bg-accent/20',
  recurrence: 'bg-accent/20',
  priority: 'bg-red-500/20',
  tag: 'bg-sky-500/20',
  list: 'bg-emerald-500/20',
  estimate: 'bg-amber-500/25',
  effort: 'bg-amber-500/25',
}

/**
 * Single-line input that highlights recognized parts ("fri 6pm", "#tag") as you type.
 * A mirror layer behind the transparent input draws the highlights at the same positions.
 */
export function SmartInput({
  value,
  onChange,
  parsed,
  placeholder,
  inputRef,
  onKeyDown,
  onBlur,
  autoFocus,
  className,
}: {
  value: string
  onChange: (value: string) => void
  parsed: ParsedTask
  placeholder?: string
  inputRef?: Ref<HTMLInputElement>
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  onBlur?: () => void
  autoFocus?: boolean
  className?: string
}) {
  const mirrorRef = useRef<HTMLDivElement>(null)

  const pieces: ReactNode[] = []
  let pos = 0
  for (const t of parsed.tokens) {
    if (t.start > pos) pieces.push(value.slice(pos, t.start))
    pieces.push(
      <mark key={t.start} className={clsx('rounded-[3px] text-transparent', TOKEN_STYLES[t.kind])}>
        {value.slice(t.start, t.end)}
      </mark>,
    )
    pos = t.end
  }
  pieces.push(value.slice(pos))

  return (
    <div className={clsx('relative min-w-0 flex-1', className)}>
      <div
        ref={mirrorRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre text-transparent"
      >
        {pieces}
      </div>
      <input
        ref={inputRef}
        value={value}
        autoFocus={autoFocus}
        data-autofocus={autoFocus || undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        // Keep the highlights aligned when long text scrolls sideways.
        onScroll={(e) => {
          if (mirrorRef.current) mirrorRef.current.scrollLeft = e.currentTarget.scrollLeft
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="done"
        autoComplete="off"
        spellCheck
        className="relative w-full bg-transparent outline-none placeholder:text-faint"
      />
    </div>
  )
}

/** Small chips under the input showing what will be set. */
export function ParsedPreview({ parsed, className }: { parsed: ParsedTask; className?: string }) {
  const { listsById } = useData()
  const today = useToday()
  const chips: ReactNode[] = []

  if (parsed.dueDate) {
    chips.push(
      <Chip key="date" icon={<CalendarDays className="size-3.5" />}>
        {formatDueDate(parsed.dueDate, today)}
      </Chip>,
    )
  }
  if (parsed.dueTime) {
    chips.push(
      <Chip key="time" icon={<Clock className="size-3.5" />}>
        {formatTime(parsed.dueTime)}
      </Chip>,
    )
  }
  if (parsed.recurrence) {
    chips.push(
      <Chip key="rec" icon={<Repeat className="size-3.5" />}>
        {describeRecurrence(parsed.recurrence)}
      </Chip>,
    )
  }
  if (parsed.listId) {
    const list = listsById.get(parsed.listId)
    if (list) {
      chips.push(
        <Chip
          key="list"
          icon={<span className="size-2 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />}
        >
          {list.name}
        </Chip>,
      )
    }
  }
  if (parsed.priority) {
    chips.push(
      <Chip key="prio" icon={<Flag className={clsx('size-3.5', PRIORITY_STYLES[parsed.priority].text)} />}>
        {PRIORITY_STYLES[parsed.priority].label}
      </Chip>,
    )
  }
  for (const tag of parsed.tags) {
    chips.push(
      <Chip key={`tag-${tag}`} icon={<Hash className="size-3.5" />}>
        {tag}
      </Chip>,
    )
  }
  if (parsed.estimateMinutes) {
    const m = parsed.estimateMinutes
    chips.push(
      <Chip key="est" icon={<Hourglass className="size-3.5" />}>
        {m < 60 ? `${m} min` : `${+(m / 60).toFixed(1)} hr`}
      </Chip>,
    )
  }
  if (parsed.effort) {
    chips.push(
      <Chip key="effort" icon={<Gauge className="size-3.5" />}>
        {parsed.effort[0].toUpperCase() + parsed.effort.slice(1)}
      </Chip>,
    )
  }

  if (chips.length === 0) return null
  return <div className={clsx('flex flex-wrap gap-1.5', className)}>{chips}</div>
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1 rounded-md bg-sunken px-2 py-0.5 text-xs text-muted">
      {icon}
      {children}
    </span>
  )
}
