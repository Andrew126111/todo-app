import clsx from 'clsx'
import { CalendarCheck, ChartNoAxesColumn, Info } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { BarChart } from '../components/BarChart'
import { EmptyState } from '../components/EmptyState'
import { Page, SkyButton } from '../components/Page'
import { db } from '../db/db'
import type { TaskEvent } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useLiveQuery } from '../hooks/useData'
import { useOpenTask } from '../hooks/useOpenTask'
import { fromISODate } from '../lib/dates'
import { openDialog } from '../lib/dialogs'
import { suggestFocusMinutes } from '../lib/focusLength'
import { type Pattern, focusLabel, overview, patterns, weeklyTrend } from '../lib/insights'
import { usePrefs } from '../lib/prefs'
import { CONFIDENCE_LABEL, percent } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { reviewDue, weekToReview } from '../lib/weekly'

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 28, label: '4 weeks' },
  { days: 90, label: '3 months' },
]

const allEvents = () => db.taskEvents.toArray()

export function Insights() {
  const [prefs] = usePrefs()
  const { tasks, lists, focusSessions, energyCheckins, postponeCounts, loaded } = useData()
  const events = useLiveQuery(allEvents, [] as TaskEvent[]).value
  const today = useToday()
  const [days, setDays] = useState(28)

  const data = { tasks, events, sessions: focusSessions, checkins: energyCheckins, lists }
  const o = overview(data, today, days)
  const trend = weeklyTrend(tasks, today, 8)
  const found = prefs.insights ? patterns(data, today, postponeCounts) : []
  const focus = suggestFocusMinutes(focusSessions, tasks, null, lists)
  const due = reviewDue(today, prefs.reviewDay, prefs.lastReviewWeek)
  const reviewed = prefs.lastReviewWeek === weekToReview(today)

  return (
    <Page
      title="Insights"
      subtitle="Patterns from how you actually work."
      action={
        <SkyButton onClick={() => openDialog('weekly')}>
          <CalendarCheck className="size-4" />
          <span className="hidden sm:inline">Weekly review</span>
        </SkyButton>
      }
    >
      <div
        className={clsx(
          'mb-8 flex items-center gap-4 rounded-3xl p-5',
          due ? 'bg-rail text-white' : 'border border-line bg-surface dark:bg-surface/70',
        )}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-text">
          <CalendarCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Weekly review</p>
          <p className={clsx('text-sm', due ? 'text-rail-text' : 'text-muted')}>
            {reviewed
              ? 'Done for this week. You can look again any time.'
              : due
                ? 'Ready for you. About 2 minutes.'
                : `Suggested every ${DAY_NAMES[prefs.reviewDay]}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openDialog('weekly')}
          className={clsx(
            'shrink-0 rounded-xl px-4 py-2 text-sm font-medium',
            due ? 'bg-accent text-accent-text' : 'bg-sunken hover:text-accent',
          )}
        >
          {reviewed ? 'Open' : 'Start'}
        </button>
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="px-1 text-sm font-semibold">Overview</h2>
        <div role="radiogroup" aria-label="Time range" className="flex gap-0.5 rounded-xl bg-sunken p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              role="radio"
              aria-checked={days === r.days}
              onClick={() => setDays(r.days)}
              className={clsx(
                'rounded-lg px-2.5 py-1 text-xs',
                days === r.days ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Tile label="Finished" value={String(o.completed)} note={`${o.created} added`} />
        <Tile
          label="Completion rate"
          value={o.created ? `${o.completionRate}%` : '—'}
          note="of tasks added in this time"
        />
        <Tile
          label="On time"
          value={o.onTime + o.late ? `${percent(o.onTime, o.onTime + o.late)}%` : '—'}
          note={o.onTime + o.late ? `${o.onTime} of ${o.onTime + o.late} with a date` : 'No dated tasks done yet'}
        />
        <Tile label="Focus time" value={focusLabel(o.focusMinutes)} note={`${o.sessions} sessions`} />
        <Tile label="Postponed" value={String(o.postponed)} note="times a task was pushed back" />
        <Tile label="Overdue now" value={String(o.overdueNow)} note={o.overdueNow ? 'Open and past their date' : 'All caught up'} />
      </div>

      <section className="mb-8 rounded-3xl border border-line bg-surface p-5 dark:bg-surface/70">
        <h2 className="text-sm font-semibold">Tasks finished per week</h2>
        <p className="mb-4 text-xs text-muted">Last 8 weeks</p>
        <BarChart
          label="Tasks finished per week, last 8 weeks"
          highlight={trend.length - 1}
          bars={trend.map((w, i) => ({
            label: i === trend.length - 1 ? 'This wk' : fromISODate(w.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            value: w.completed,
            detail: `Week of ${fromISODate(w.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${w.completed} finished`,
          }))}
        />
      </section>

      <h2 className="mb-1 px-1 text-sm font-semibold">Patterns</h2>
      <p className="mb-3 px-1 text-xs text-muted">
        Each one shows what it's based on. Patterns from little data are marked Early.
      </p>
      {!prefs.insights ? (
        <EmptyState icon={ChartNoAxesColumn} title="Patterns are turned off">
          Your history is still kept. <Link to="/settings" className="text-accent underline">Turn them back on</Link> in Settings.
        </EmptyState>
      ) : !loaded ? null : (
        <div className="grid gap-3 md:grid-cols-2">
          <PatternCard
            pattern={{
              id: 'focus-length',
              title: 'Your focus length',
              text: `${focus.minutes} minutes is your suggested session length. ${focus.reason}`,
              confidence: focus.basedOn >= 15 ? 'medium' : 'early',
              basis: focus.basedOn ? `Based on ${focus.basedOn} sessions` : 'Finish 3 sessions to personalize it',
              badge: focus.basedOn ? undefined : 'Default',
            }}
          />
          {found.map((p) => (
            <PatternCard key={p.id} pattern={p} />
          ))}
          {found.length === 0 && (
            <div className="flex gap-3 rounded-3xl border border-dashed border-line p-5 text-sm text-muted md:col-span-1">
              <Info className="mt-0.5 size-4 shrink-0" />
              <p>
                More patterns appear after about 10 finished tasks and 5 focus sessions. Your history has been
                recorded from day one.
              </p>
            </div>
          )}
        </div>
      )}
    </Page>
  )
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:bg-surface/70">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 font-display text-3xl leading-tight">{value}</p>
      <p className="mt-0.5 truncate text-xs text-faint">{note}</p>
    </div>
  )
}

function PatternCard({ pattern }: { pattern: Pattern }) {
  const { openTask } = useOpenTask()
  const { postponeCounts } = useData()
  return (
    <article className="flex flex-col rounded-3xl border border-line bg-surface p-5 dark:bg-surface/70">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold">{pattern.title}</h3>
        <span
          className={clsx(
            'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
            pattern.confidence === 'early' || pattern.badge ? 'bg-sunken text-muted' : 'bg-accent-soft text-accent',
          )}
        >
          {pattern.badge ?? CONFIDENCE_LABEL[pattern.confidence]}
        </span>
      </div>
      <p className="text-[15px] leading-snug">{pattern.text}</p>
      {pattern.chart && (
        <div className="mt-4">
          <BarChart label={pattern.title} bars={pattern.chart} height={70} />
        </div>
      )}
      {pattern.tasks && (
        <ul className="mt-3 flex flex-col gap-1">
          {pattern.tasks.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => openTask(t.id, { breakdown: true })}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunken"
              >
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                <span className="shrink-0 text-xs text-muted">{postponeCounts.get(t.id)}×</span>
                <span className="shrink-0 text-xs font-medium text-accent">Break down</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto pt-3 text-xs text-faint">{pattern.basis}</p>
    </article>
  )
}
