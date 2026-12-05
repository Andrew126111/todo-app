import clsx from 'clsx'
import { ArrowRight, Cloud, CloudRain, CloudSun, type LucideIcon, Sun } from 'lucide-react'
import { type KeyboardEvent, useRef, useState } from 'react'
import { AddTask } from '../components/AddTask'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { moveTasks } from '../db/tasks'
import { tasksByDate } from '../db/selectors'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useRanking } from '../hooks/useRanking'
import { addDays, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { plural } from '../lib/stats'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'
import { usePrefs } from '../lib/prefs'
import { monthGrid, monthOf } from '../lib/month'
import { MonthCalendar } from '../components/MonthCalendar'
import { BUSY_MINUTES, FORECAST_LABEL, type Forecast, dayMinutes, forecastFor, suggestLighten } from '../lib/week'

const FORECAST_ICON: Record<Forecast, LucideIcon> = {
  clear: Sun,
  light: CloudSun,
  busy: Cloud,
  packed: CloudRain,
}

/** Upcoming: the week ahead as a forecast, or the whole month as a calendar. */
export function Upcoming() {
  const [prefs] = usePrefs()
  return prefs.upcomingView === 'month' ? <MonthView /> : <WeekView />
}

/** Switch between the week forecast and the month calendar. */
function ViewSwitch() {
  const [prefs, setPrefs] = usePrefs()
  return (
    <div role="radiogroup" aria-label="View" className="mb-5 flex w-fit gap-0.5 rounded-xl bg-sunken p-0.5">
      {(
        [
          ['week', 'Week'],
          ['month', 'Month'],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={prefs.upcomingView === value}
          onClick={() => setPrefs({ upcomingView: value })}
          className={clsx(
            'rounded-lg px-4 py-1.5 text-sm',
            prefs.upcomingView === value ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** A whole month, with deadlines marked. Tap a day to see and add its tasks. */
function MonthView() {
  const today = useToday()
  const { tasks } = useData()
  const ranking = useRanking()
  const [month, setMonth] = useState(() => monthOf(today))
  const [picked, setPicked] = useState(today)
  const days = monthGrid(month)
  const byDate = tasksByDate(tasks, days)
  const selected = days.includes(picked) ? picked : month
  // The selected day plus the 6 after it, so "move to a lighter day" has somewhere to go.
  const around = Array.from({ length: 7 }, (_, i) => toISODate(addDays(fromISODate(selected), i)))
  const week = tasksByDate(tasks, around)
  const dayTasks = week.get(selected) ?? []
  const inMonth = tasks.filter(
    (t) => !t.deletedAt && !t.parentId && t.status === 'open' && t.dueDate?.startsWith(month.slice(0, 7)),
  )
  const deadlines = inMonth.filter((t) => t.priority === 1).length

  return (
    <Page
      title="Upcoming"
      subtitle={
        inMonth.length
          ? `${plural(inMonth.length, 'task')} this month${deadlines ? `, ${plural(deadlines, 'deadline')}` : ''}.`
          : 'Your month ahead.'
      }
    >
      <ViewSwitch />
      <MonthCalendar
        month={month}
        today={today}
        selected={selected}
        byDate={byDate}
        onSelect={setPicked}
        onMonth={setMonth}
      />
      <DayDetail
        date={selected}
        today={today}
        tasks={ranking.order(dayTasks)}
        week={week}
        leastImportant={ranking
          .rank(dayTasks)
          .map((r) => r.task)
          .reverse()}
      />
    </Page>
  )
}

/** The week ahead as a forecast: how full each day is, then the chosen day's tasks. */
function WeekView() {
  const today = useToday()
  const { tasks } = useData()
  const ranking = useRanking()
  const dates = Array.from({ length: 7 }, (_, i) => toISODate(addDays(fromISODate(today), i)))
  const week = tasksByDate(tasks, dates)
  const [picked, setPicked] = useState<string | null>(null)
  const selected = picked && dates.includes(picked) ? picked : today

  const dayTasks = week.get(selected) ?? []
  const lastDate = dates[dates.length - 1]
  const later = tasks
    .filter((t) => !t.deletedAt && !t.parentId && t.status === 'open' && t.dueDate && t.dueDate > lastDate)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!) || a.priority - b.priority)
  const weekMinutes = dates.reduce((sum, d) => sum + dayMinutes(week.get(d)!), 0)

  return (
    <Page
      title="Upcoming"
      subtitle={weekMinutes ? `About ${formatMinutes(roundMinutes(weekMinutes))} planned this week.` : 'Your week ahead.'}
    >
      <ViewSwitch />
      <WeekStrip dates={dates} today={today} week={week} selected={selected} onSelect={setPicked} />

      <DayDetail
        date={selected}
        today={today}
        tasks={ranking.order(dayTasks)}
        week={week}
        leastImportant={ranking
          .rank(dayTasks)
          .map((r) => r.task)
          .reverse()}
      />

      {later.length > 0 && (
        <Section title="Later" count={later.length} collapsible defaultOpen={false}>
          <TaskList tasks={later} />
        </Section>
      )}
    </Page>
  )
}

function dayName(date: string, today: string, style: 'long' | 'short') {
  const diff = Math.round((fromISODate(date).getTime() - fromISODate(today).getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1 && style === 'long') return 'Tomorrow'
  return fromISODate(date).toLocaleDateString(undefined, { weekday: style })
}

const roundMinutes = (m: number) => (m >= 60 ? Math.round(m / 15) * 15 : m)

function WeekStrip({
  dates,
  today,
  week,
  selected,
  onSelect,
}: {
  dates: string[]
  today: string
  week: Map<string, Task[]>
  selected: string
  onSelect: (date: string) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, i: number) {
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null
    if (next === null || next < 0 || next >= dates.length) return
    e.preventDefault()
    onSelect(dates[next])
    refs.current[next]?.focus()
  }

  return (
    <div data-tour="week" role="tablist" aria-label="Days this week" className="mb-8 grid grid-cols-7 gap-1.5 md:gap-2.5">
      {dates.map((date, i) => {
        const list = week.get(date)!
        const forecast = forecastFor(list)
        const Icon = FORECAST_ICON[forecast]
        const minutes = dayMinutes(list)
        const fill = Math.min(1, minutes / BUSY_MINUTES)
        const active = date === selected
        const isToday = date === today
        return (
          <button
            key={date}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            aria-label={`${dayName(date, today, 'long')}, ${FORECAST_LABEL[forecast]}, ${plural(list.length, 'task')}`}
            onClick={() => onSelect(date)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={clsx(
              'flex flex-col items-center gap-1.5 rounded-2xl border px-0.5 pt-2.5 pb-2 transition-colors md:items-start md:px-3.5 md:pt-3 md:pb-3',
              active
                ? 'border-transparent bg-accent text-accent-text shadow-sm'
                : 'border-line bg-surface hover:border-accent/40 dark:bg-surface/70',
            )}
          >
            <span
              className={clsx(
                'text-[11px] font-semibold tracking-wide uppercase',
                active ? 'opacity-80' : isToday ? 'text-accent' : 'text-faint',
              )}
            >
              {isToday ? (
                <>
                  <span className="md:hidden">{fromISODate(date).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                  <span className="hidden md:inline">Today</span>
                </>
              ) : (
                dayName(date, today, 'short')
              )}
            </span>
            <span className="font-display text-2xl leading-none md:text-3xl">{fromISODate(date).getDate()}</span>
            <Icon className={clsx('size-4 md:size-5', active ? 'opacity-90' : 'text-muted')} aria-hidden />
            <span className="hidden text-xs md:block">
              <span className={active ? '' : 'text-muted'}>{FORECAST_LABEL[forecast]}</span>
            </span>
            <span
              aria-hidden
              className={clsx('h-1 w-7 overflow-hidden rounded-full md:w-full', active ? 'bg-white/30' : 'bg-sunken')}
            >
              <span
                className={clsx('block h-full rounded-full', active ? 'bg-accent-text' : 'bg-accent')}
                style={{ width: `${fill * 100}%` }}
              />
            </span>
          </button>
        )
      })}
    </div>
  )
}

function DayDetail({
  date,
  today,
  tasks,
  week,
  leastImportant,
}: {
  date: string
  today: string
  tasks: Task[]
  week: Map<string, Task[]>
  leastImportant: Task[]
}) {
  const forecast = forecastFor(tasks)
  const minutes = dayMinutes(tasks)
  const suggestion = suggestLighten(date, leastImportant, week)
  const fullDate = fromISODate(date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })

  async function lighten() {
    if (!suggestion) return
    const undo = await moveTasks(
      suggestion.tasks.map((t) => t.id),
      suggestion.to,
    )
    showToast(`Moved ${plural(suggestion.tasks.length, 'task')} to ${dayName(suggestion.to, today, 'long')}`, {
      label: 'Undo',
      run: undo,
    })
  }

  return (
    <section role="tabpanel" aria-label={dayName(date, today, 'long')} className="mb-10">
      <div className="mb-4 px-1">
        <h2 className="font-display text-3xl leading-tight">{dayName(date, today, 'long')}</h2>
        <p className="mt-0.5 text-sm text-muted">
          {fullDate}
          {tasks.length > 0 && (
            <>
              {' · '}
              {FORECAST_LABEL[forecast]}
              {' · '}
              {plural(tasks.length, 'task')}, about {formatMinutes(roundMinutes(minutes))}
            </>
          )}
        </p>
      </div>

      {suggestion && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-accent-soft p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm">
            <span className="font-semibold">This day is packed.</span> Move{' '}
            {suggestion.tasks.length === 1 ? (
              <>“{suggestion.tasks[0].title}”</>
            ) : (
              plural(suggestion.tasks.length, 'smaller task')
            )}{' '}
            to {dayName(suggestion.to, today, 'long')}, your lightest day?
          </p>
          <button
            type="button"
            onClick={lighten}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-sm font-medium text-accent-text"
          >
            Move <ArrowRight className="size-4" />
          </button>
        </div>
      )}

      {tasks.length ? (
        <TaskList tasks={tasks} hideDate />
      ) : (
        <p className="px-1 pb-2 text-sm text-muted">Nothing planned. A clear day.</p>
      )}
      <AddTask key={date} collapsed defaults={{ dueDate: date }} />
    </section>
  )
}
