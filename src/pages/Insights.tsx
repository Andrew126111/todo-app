import clsx from 'clsx'
import { CalendarCheck, ChartNoAxesColumn, Info } from 'lucide-react'
import { Link } from 'react-router'
import { BarChart } from '../components/BarChart'
import { EmptyState } from '../components/EmptyState'
import { FocusClock } from '../components/insights/FocusClock'
import { Heatmap } from '../components/insights/Heatmap'
import { WeekHero } from '../components/insights/WeekHero'
import { Page, SkyButton } from '../components/Page'
import { PipArt } from '../components/PipArt'
import { db } from '../db/db'
import type { TaskEvent } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useLiveQuery } from '../hooks/useData'
import { useOpenTask } from '../hooks/useOpenTask'
import { openDialog } from '../lib/dialogs'
import { suggestFocusMinutes } from '../lib/focusLength'
import { type Pattern, patterns } from '../lib/insights'
import { usePrefs } from '../lib/prefs'
import { CONFIDENCE_LABEL } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { reviewDue, weekToReview } from '../lib/weekly'
import { doneByDay, focusByHour, streak, weekSummary } from '../lib/wrapped'

const allEvents = () => db.taskEvents.toArray()

/** Insights: your week, your streak, a heatmap of what you finished, and when you focus best. */
export function Insights() {
  const [prefs] = usePrefs()
  const { tasks, lists, focusSessions, energyCheckins, postponeCounts, loaded } = useData()
  const events = useLiveQuery(allEvents, [] as TaskEvent[]).value
  const today = useToday()

  const data = { tasks, events, sessions: focusSessions, checkins: energyCheckins, lists }
  const byDay = doneByDay(tasks)
  const runs = streak(byDay, today)
  const week = weekSummary(tasks, focusSessions, today)
  const found = prefs.insights ? patterns(data, today, postponeCounts) : []
  const focus = suggestFocusMinutes(focusSessions, tasks, null, lists)
  const due = reviewDue(today, prefs.reviewDay, prefs.lastReviewWeek)
  const reviewed = prefs.lastReviewWeek === weekToReview(today)

  return (
    <Page
      title="Insights"
      subtitle="How your days are going."
      action={
        <SkyButton onClick={() => openDialog('weekly')}>
          <CalendarCheck className="size-4" />
          <span>Weekly review</span>
        </SkyButton>
      }
    >
      {due && !reviewed && (
        <button
          type="button"
          onClick={() => openDialog('weekly')}
          className="mb-5 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-left text-sm"
        >
          <CalendarCheck className="size-5 shrink-0 text-accent" />
          <span className="flex-1">
            <span className="font-medium">Your weekly review is ready.</span> About 2 minutes.
          </span>
          <span className="shrink-0 font-medium text-accent">Start</span>
        </button>
      )}

      {loaded && <WeekHero week={week} streak={runs} />}
      <Heatmap byDay={byDay} today={today} best={runs.best} />

      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <FocusClock hours={focusByHour(focusSessions)} />

        <section>
          <h2 className="mb-3 flex items-center gap-2 px-1 font-display text-2xl leading-tight">
            <PipArt pose="idle" size={34} feet={false} />
            Things Pip noticed
          </h2>
          {!prefs.insights ? (
            <EmptyState icon={ChartNoAxesColumn} title="Patterns are turned off">
              Your history is still kept. <Link to="/settings" className="text-accent underline">Turn them back on</Link> in Settings.
            </EmptyState>
          ) : !loaded ? null : (
            <div className="flex flex-col gap-3">
              <PatternCard
                pattern={{
                  id: 'focus-length',
                  title: 'Your focus length',
                  text: `${focus.minutes} minutes is your sweet spot. ${focus.reason}`,
                  confidence: focus.basedOn >= 15 ? 'medium' : 'early',
                  basis: focus.basedOn ? `Based on ${focus.basedOn} sessions` : 'Finish 3 sessions to personalize it',
                  badge: focus.basedOn ? undefined : 'Default',
                }}
              />
              {found.map((p) => (
                <PatternCard key={p.id} pattern={p} />
              ))}
              {found.length === 0 && (
                <div className="flex gap-3 rounded-3xl border border-dashed border-line p-5 text-sm text-muted">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <p>I'll have more to say after about 10 finished tasks and 5 focus sessions.</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </Page>
  )
}

function PatternCard({ pattern }: { pattern: Pattern }) {
  const { openTask } = useOpenTask()
  const { postponeCounts } = useData()
  return (
    <article className="relative flex flex-col rounded-3xl rounded-tl-md border border-line bg-surface p-5 dark:bg-surface/70">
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
