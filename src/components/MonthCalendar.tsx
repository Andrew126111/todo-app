import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import type { Task } from '../db/types'
import { addDays, fromISODate, toISODate } from '../lib/dates'
import { monthGrid, monthOf, shiftMonth } from '../lib/month'

/** A deadline: a must-do task (like an exam). */
const isDeadline = (t: Task) => t.priority === 1

const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(2026, 1, i + 1).toLocaleDateString(undefined, { weekday: 'short' }),
) // Feb 1, 2026 is a Sunday.

/**
 * A month at a glance: each day shows how many tasks it has, and deadlines stand out.
 * Tap a day to see and add its tasks below.
 */
export function MonthCalendar({
  month,
  today,
  selected,
  byDate,
  onSelect,
  onMonth,
}: {
  /** First of the month, YYYY-MM-01. */
  month: string
  today: string
  selected: string
  byDate: Map<string, Task[]>
  onSelect: (date: string) => void
  onMonth: (month: string) => void
}) {
  const days = monthGrid(month)
  const title = fromISODate(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const inMonth = (d: string) => d.slice(0, 7) === month.slice(0, 7)

  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = toISODate(addDays(fromISODate(selected), step))
    if (!inMonth(next)) onMonth(monthOf(next))
    onSelect(next)
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus(),
    )
  }

  return (
    <div className="mb-8">
      <div className="mb-3 flex items-center gap-2 px-1">
        <h2 className="flex-1 font-display text-2xl leading-tight" aria-live="polite">
          {title}
        </h2>
        {monthOf(today) !== month && (
          <button
            type="button"
            onClick={() => {
              onMonth(monthOf(today))
              onSelect(today)
            }}
            className="rounded-lg bg-sunken px-3 py-1.5 text-sm text-muted hover:text-text"
          >
            Today
          </button>
        )}
        <button
          type="button"
          onClick={() => onMonth(shiftMonth(month, -1))}
          aria-label="Previous month"
          className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-text"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => onMonth(shiftMonth(month, 1))}
          aria-label="Next month"
          className="rounded-lg p-2 text-muted hover:bg-sunken hover:text-text"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 md:gap-1.5" onKeyDown={onKey}>
        {WEEKDAYS.map((w) => (
          <div key={w} aria-hidden className="pb-1 text-center text-[11px] font-medium text-muted uppercase">
            {w}
          </div>
        ))}
        {days.map((date) => {
          const tasks = byDate.get(date) ?? []
          const deadlines = tasks.filter(isDeadline)
          const others = tasks.filter((t) => !isDeadline(t))
          const isToday = date === today
          const isSelected = date === selected
          const past = date < today
          const label = [
            fromISODate(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
            tasks.length ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}` : 'nothing planned',
            deadlines.length ? `${deadlines.length} ${deadlines.length === 1 ? 'deadline' : 'deadlines'}` : '',
          ]
            .filter(Boolean)
            .join(', ')
          // Deadlines first, so they're the ones you see when a day is full.
          const preview = [...deadlines, ...others]
          return (
            <button
              key={date}
              type="button"
              data-day={date}
              aria-label={label}
              aria-pressed={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                if (!inMonth(date)) onMonth(monthOf(date))
                onSelect(date)
              }}
              className={clsx(
                'flex min-h-14 flex-col items-stretch gap-0.5 rounded-xl p-1 text-left transition-colors md:min-h-24 md:p-1.5',
                isSelected
                  ? 'bg-accent text-accent-text'
                  : deadlines.length && !past
                    ? 'bg-rose-500/10 hover:bg-rose-500/15'
                    : 'bg-surface hover:bg-sunken dark:bg-surface/70',
                !inMonth(date) && !isSelected && 'opacity-40',
                past && !isSelected && inMonth(date) && 'opacity-60',
              )}
            >
              <span
                className={clsx(
                  'flex size-6 items-center justify-center self-center rounded-full text-sm tabular-nums md:self-start',
                  isToday && !isSelected && 'bg-accent font-semibold text-accent-text',
                  isToday && isSelected && 'bg-accent-text font-semibold text-accent',
                )}
              >
                {fromISODate(date).getDate()}
              </span>

              {/* Phones: a dot per task (deadlines as flags). */}
              {tasks.length > 0 && (
                <span aria-hidden className="flex flex-wrap items-center justify-center gap-0.5 md:hidden">
                  {deadlines.length > 0 && (
                    <Flag className={clsx('size-3', isSelected ? 'text-accent-text' : 'text-rose-500')} fill="currentColor" />
                  )}
                  {others.slice(0, deadlines.length ? 2 : 3).map((t) => (
                    <span key={t.id} className={clsx('size-1.5 rounded-full', isSelected ? 'bg-accent-text' : 'bg-accent')} />
                  ))}
                  {tasks.length > 3 && (
                    <span className={clsx('text-[10px] leading-none', isSelected ? '' : 'text-muted')}>+</span>
                  )}
                </span>
              )}

              {/* Bigger screens: the first few task names. */}
              <span aria-hidden className="hidden min-w-0 flex-col gap-0.5 md:flex">
                {preview.slice(0, 3).map((t) => (
                  <span
                    key={t.id}
                    className={clsx(
                      'flex items-center gap-1 truncate rounded px-1 text-[11px] leading-4',
                      isSelected
                        ? 'bg-white/20'
                        : isDeadline(t)
                          ? 'bg-rose-500/15 font-medium text-rose-700 dark:text-rose-200'
                          : 'bg-accent-soft text-text',
                    )}
                  >
                    {isDeadline(t) && <Flag className="size-2.5 shrink-0" fill="currentColor" />}
                    <span className="truncate">{t.title}</span>
                  </span>
                ))}
                {tasks.length > 3 && (
                  <span className={clsx('px-1 text-[11px]', isSelected ? '' : 'text-muted')}>+{tasks.length - 3} more</span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <p className="mt-2 flex items-center gap-3 px-1 text-xs text-muted">
        <span className="flex items-center gap-1">
          <Flag className="size-3 text-rose-500" fill="currentColor" /> Deadline (a must-do)
        </span>
        <span className="flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-accent" /> Task
        </span>
      </p>
    </div>
  )
}
