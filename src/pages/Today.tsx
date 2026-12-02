import clsx from 'clsx'
import { Link } from 'react-router'
import { Archive, ArrowRight, CalendarCheck, Inbox, Moon, Split, Sun, Timer } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { AddTask } from '../components/AddTask'
import { EmptyState } from '../components/EmptyState'
import { Page, SkyButton } from '../components/Page'
import { Section } from '../components/Section'
import { SortableTaskList } from '../components/SortableTaskList'
import { TaskList } from '../components/TaskItem'
import { doneToday, inboxTasks, staleTasks, subtasksOf, todayTasks, totalEstimate } from '../db/selectors'
import { addEnergyCheckin, moveTasks, setTaskOrder } from '../db/tasks'
import type { EnergyCheckin, Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { useOpenTask } from '../hooks/useOpenTask'
import { useRanking } from '../hooks/useRanking'
import { formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { openDialog } from '../lib/dialogs'
import { suggestFocusMinutes } from '../lib/focusLength'
import { startFocus } from '../lib/focusTimer'
import { greetingFor } from '../lib/greeting'
import { snoozeCard, usePrefs } from '../lib/prefs'
import { explain } from '../lib/priority'
import { breakdownReason } from '../lib/templates'
import { showToast } from '../lib/toast'
import { useHour } from '../lib/useHour'
import { useToday } from '../lib/useToday'
import { reviewDue } from '../lib/weekly'

export function Today() {
  const today = useToday()
  const hour = useHour()
  const [prefs, setPrefs] = usePrefs()
  const { tasks, loaded, postponeCounts } = useData()
  const { openTask } = useOpenTask()
  const ranking = useRanking()
  const sections = todayTasks(tasks, today)
  const overdue = ranking.order(sections.overdue)
  const dueToday = ranking.order(sections.today)
  const done = doneToday(tasks, today)
  const stale = staleTasks(tasks, today)
  const left = overdue.length + dueToday.length
  const { minutes } = totalEstimate([...overdue, ...dueToday])
  const evening = hour >= prefs.eveningHour
  const date = fromISODate(today)

  async function moveOverdueToToday() {
    const undo = await moveTasks(
      overdue.map((t) => t.id),
      today,
    )
    showToast(`Moved ${overdue.length} to today`, { label: 'Undo', run: undo })
  }

  /** Saves a new position after dragging. Dragging in smart order switches to your own order. */
  async function move(list: Task[], id: string, to: number) {
    const ordered = list.filter((t) => t.id !== id)
    ordered.splice(to, 0, list.find((t) => t.id === id)!)
    const base = Math.min(...list.map((t) => t.order))
    for (const [i, t] of ordered.entries()) {
      const order = base + i
      if (t.order !== order) await setTaskOrder(t.id, order)
    }
    if (prefs.todaySort === 'smart') {
      setPrefs({ todaySort: 'manual' })
      showToast('Switched to your order', { label: 'Use smart order', run: () => setPrefs({ todaySort: 'smart' }) })
    }
  }

  const snoozed = (key: string) => prefs.snoozed[key] === today
  const showReview = reviewDue(today, prefs.reviewDay, prefs.lastReviewWeek) && !snoozed('review')
  // One "Not now" quiets break-down suggestions for the rest of the day.
  const toBreakDown = !snoozed('breakdown') && [...overdue, ...dueToday].find(
    (t) =>
      breakdownReason(t, postponeCounts.get(t.id) ?? 0, subtasksOf(tasks, t.id).length),
  )

  const nothingLeft = loaded && left === 0
  const showWrap =
    prefs.eveningWrap && evening && prefs.lastWrapDate !== today && (done.length > 0 || left > 0)

  return (
    <Page
      hero
      title={<AnimatedGreeting text={greetingFor(hour, today, prefs.name, prefs.varyGreeting)} />}
      subtitle={date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
      action={
        <>
          {done.length + left > 0 && <ProgressRing done={done.length} total={done.length + left} />}
          <SkyButton tour="plan" onClick={() => openDialog(evening ? 'evening' : 'morning')}>
            {evening ? <Moon className="size-4" /> : <Sun className="size-4" />}
            <span>{evening ? 'Wrap up' : 'Plan my day'}</span>
          </SkyButton>
        </>
      }
      aside={<TodayAside />}
    >
      <TopCard
        cards={[
          showWrap && {
            key: 'wrap',
            icon: <Moon className="size-4" />,
            text: done.length
              ? `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'} today. Wrap up and set up tomorrow?`
              : 'Wrap up your day and set up tomorrow?',
            action: 'Wrap up',
            onAction: () => openDialog('evening'),
            onDismiss: () => setPrefs({ lastWrapDate: today }),
          },
          showReview && {
            key: 'review',
            icon: <CalendarCheck className="size-4" />,
            text: 'Your weekly review is ready. About 2 minutes.',
            action: 'Start',
            onAction: () => openDialog('weekly'),
            onDismiss: () => snoozeCard('review', today),
          },
          toBreakDown && {
            key: `breakdown:${toBreakDown.id}`,
            icon: <Split className="size-4" />,
            text: `“${toBreakDown.title}”: ${breakdownReason(toBreakDown, postponeCounts.get(toBreakDown.id) ?? 0, 0)}`,
            action: 'Break it down',
            onAction: () => openTask(toBreakDown.id, { breakdown: true }),
            onDismiss: () => snoozeCard('breakdown', today),
          },
          stale.length > 0 &&
            !snoozed('stale') && {
              key: 'stale',
              icon: <Archive className="size-4" />,
              text: `${stale.length} ${stale.length === 1 ? 'task hasn’t' : 'tasks haven’t'} been touched in 2+ weeks. Still want ${stale.length === 1 ? 'it' : 'them'}?`,
              action: 'Review',
              onAction: () => openDialog('review'),
              onDismiss: () => snoozeCard('stale', today),
            },
        ]}
      />

      <div className="mb-7" data-tour="add">
        <AddTask defaults={{ dueDate: today }} placeholder="Add a task for today" />
      </div>

      {left > 1 && (
        <div className="-mt-3 mb-5 flex items-center gap-3">
          <SortToggle />
        </div>
      )}

      {overdue.length > 0 && (
        <Section
          title="Overdue"
          count={overdue.length}
          tone="danger"
          action={
            <button
              type="button"
              onClick={() => void moveOverdueToToday()}
              className="text-xs font-medium text-accent hover:underline"
            >
              Move all to today
            </button>
          }
        >
          <SortableTaskList tasks={overdue} onMove={(id, to) => void move(overdue, id, to)} />
        </Section>
      )}

      {dueToday.length > 0 && (
        <Section
          title={`${dueToday.length} ${dueToday.length === 1 ? 'thing' : 'things'} today`}
          action={minutes > 0 && <span className="text-xs font-normal text-muted">≈ {formatMinutes(minutes)}</span>}
        >
          <SortableTaskList tasks={dueToday} hideDate onMove={(id, to) => void move(dueToday, id, to)} />
        </Section>
      )}

      {nothingLeft && (
        <div className="mb-8">
          <EmptyState icon={Sun} title={done.length > 0 ? 'All done for today' : 'A clear day'}>
            {done.length > 0
              ? `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'}. Nice work.`
              : 'Add something above, or give tasks a due date of today.'}
          </EmptyState>
        </div>
      )}

      {done.length > 0 && (
        <Section title="Done today" count={done.length} collapsible defaultOpen={false}>
          <TaskList tasks={done} hideDate />
        </Section>
      )}
    </Page>
  )
}

/** The greeting, revealed a word at a time each time you open Today. */
function AnimatedGreeting({ text }: { text: string }) {
  const words = text.split(' ')
  return (
    <>
      <span className="sr-only">{text}</span>
      <span key={text} aria-hidden>
        {words.map((word, i) => (
          <span key={i}>
            <span className="greeting-word" style={{ animationDelay: `${120 + i * 110}ms` }}>
              {word}
            </span>
            {i < words.length - 1 && ' '}
          </span>
        ))}
      </span>
    </>
  )
}

/** Side column: the best task to do now (and why), an energy check-in, and the Inbox. */
function TodayAside() {
  const { tasks, focusSessions, lists } = useData()
  const today = useToday()
  const [prefs] = usePrefs()
  const { openTask } = useOpenTask()
  const ranking = useRanking()
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const top = ranking.rank([...overdue, ...dueToday])[0]
  const inbox = inboxTasks(tasks).length
  const [showWhy, setShowWhy] = useState(false)
  const why = top ? explain(top) : null

  return (
    <>
      {top && why && (
        <div data-tour="next" className="rounded-3xl bg-rail p-5 text-white ring-1 ring-white/5">
          <p className="text-xs text-rail-text">Up next</p>
          <p className="mt-1 mb-3 font-display text-[26px] leading-[1.1] break-words">{top.task.title}</p>
          {why.up.length > 0 && (
            <button
              type="button"
              aria-expanded={showWhy}
              onClick={() => setShowWhy(!showWhy)}
              className="mb-3 text-xs text-rail-text underline decoration-white/20 underline-offset-4 hover:text-white"
            >
              Why is this first?
            </button>
          )}
          {showWhy && (
            <ul className="mb-4 flex flex-col gap-1 text-xs">
              {why.up.slice(0, 4).map((f) => (
                <li key={f.label} className="flex gap-2">
                  <span className="text-emerald-300">+</span>
                  {f.label}
                </li>
              ))}
              {why.down.slice(0, 2).map((f) => (
                <li key={f.label} className="flex gap-2 text-rail-text">
                  <span>−</span>
                  {f.label}
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const { minutes } = suggestFocusMinutes(focusSessions, tasks, top.task.listId, lists)
                void startFocus(top.task.id, minutes)
              }}
              className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-sm font-medium text-accent-text"
            >
              <Timer className="size-4" />
              Focus
            </button>
            <button
              type="button"
              onClick={() => openTask(top.task.id)}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/15"
            >
              Open
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      )}
      {prefs.energyCheckin && <EnergyCheck />}
      <div className="rounded-3xl border border-line bg-surface p-5 dark:bg-surface/70">
        <Link to="/inbox" className="flex items-center gap-2 text-xs text-muted hover:text-accent">
          <Inbox className="size-3.5" />
          Inbox
          <ArrowRight className="size-3" />
        </Link>
        {inbox > 0 ? (
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-sm">{inbox} to sort</span>
            <button
              type="button"
              onClick={() => openDialog('sortInbox')}
              className="text-sm font-medium text-accent hover:underline"
            >
              Sort →
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">All sorted.</p>
        )}
      </div>
    </>
  )
}

const ENERGY_LABELS = ['Very low', 'Low', 'Okay', 'Good', 'Great']

/** One tap to note your energy now. Helps "Plan my day" learn your strong times. */
function EnergyCheck() {
  const { energyCheckins } = useData()
  const hour = useHour()
  const today = useToday()
  const last = energyCheckins.at(-1)
  // A check-in counts for 3 hours.
  const recent = last && toISODate(new Date(last.at)) === today && hour - new Date(last.at).getHours() < 3

  return (
    <div className="rounded-3xl border border-line bg-surface p-5 dark:bg-surface/70">
      <p className="text-xs text-muted">Energy right now</p>
      {recent ? (
        <p className="mt-2 text-sm">
          {ENERGY_LABELS[last.level - 1]}{' '}
          <span className="text-muted">
            at {new Date(last.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          </span>
        </p>
      ) : (
        <div role="group" aria-label="Energy level" className="mt-2.5 flex items-end gap-1.5">
          {([1, 2, 3, 4, 5] as EnergyCheckin['level'][]).map((level) => (
            <button
              key={level}
              type="button"
              title={ENERGY_LABELS[level - 1]}
              aria-label={ENERGY_LABELS[level - 1]}
              onClick={() => {
                void addEnergyCheckin(level)
                showToast(`Energy noted: ${ENERGY_LABELS[level - 1].toLowerCase()}`)
              }}
              className="group flex h-9 flex-1 items-end justify-center rounded-lg bg-sunken p-1 hover:bg-accent-soft"
            >
              <span
                className="w-2 rounded-full bg-faint group-hover:bg-accent"
                style={{ height: `${level * 20}%` }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SortToggle() {
  const [prefs, setPrefs] = usePrefs()
  return (
    <div role="radiogroup" aria-label="Order" className="flex gap-0.5 rounded-xl bg-sunken p-0.5">
      {(
        [
          ['smart', 'Smart order'],
          ['manual', 'My order'],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={prefs.todaySort === value}
          onClick={() => setPrefs({ todaySort: value })}
          title={value === 'smart' ? 'Ranked by deadline, priority and more' : 'The order you dragged them into'}
          className={clsx(
            'rounded-lg px-2.5 py-1 text-xs',
            prefs.todaySort === value ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Today's progress, drawn in the sky's ink color. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 17
  const c = 2 * Math.PI * r
  const pct = total ? done / total : 0
  return (
    <div
      className="relative size-12 rounded-full bg-white/30 backdrop-blur-sm dark:bg-white/10"
      role="img"
      aria-label={`${done} of ${total} done today`}
      title={`${done} of ${total} done`}
    >
      <svg viewBox="0 0 44 44" className="size-12 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${pct * c} ${c}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">
        {done}/{total}
      </span>
    </div>
  )
}

interface CardProps {
  key: string
  icon: ReactNode
  text: string
  action: string
  onAction: () => void
  onDismiss?: () => void
}

/**
 * Only the most useful suggestion shows at a time, so opening Today never means
 * facing a stack of requests. Saying "Not now" lets the next one through.
 */
function TopCard({ cards }: { cards: (CardProps | false | null | undefined | 0)[] }) {
  const card = cards.find((c): c is CardProps => !!c)
  if (!card) return null
  const { key, ...props } = card
  return <Card key={key} {...props} />
}

function Card({
  icon,
  text,
  action,
  onAction,
  onDismiss,
}: {
  icon: ReactNode
  text: string
  action: string
  onAction: () => void
  onDismiss?: () => void
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-accent-soft px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-accent dark:bg-white/10">
        {icon}
      </span>
      <p className="min-w-[12rem] flex-1 text-sm">{text}</p>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-black/5">
            Not now
          </button>
        )}
        <button
          type="button"
          onClick={onAction}
          className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-text"
        >
          {action}
        </button>
      </div>
    </div>
  )
}
