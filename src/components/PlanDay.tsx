import clsx from 'clsx'
import { useState } from 'react'
import { CalendarClock, Moon, Sun, Sunrise, Sunset, X } from 'lucide-react'
import { todayTasks } from '../db/selectors'
import { setTaskOrder } from '../db/tasks'
import { useData } from '../hooks/DataContext'
import { useRanking } from '../hooks/useRanking'
import { formatMinutes } from '../lib/dates'
import { type PlannedItem, defaultMinutes, effortOf, minutesLabel, planDay } from '../lib/energy'
import { type PeakTime, usePrefs } from '../lib/prefs'
import { showToast } from '../lib/toast'
import { useToday } from '../lib/useToday'

const PEAKS: { value: PeakTime; label: string; icon: typeof Sun }[] = [
  { value: 'morning', label: 'Morning', icon: Sunrise },
  { value: 'afternoon', label: 'Afternoon', icon: Sun },
  { value: 'evening', label: 'Evening', icon: Sunset },
  { value: 'night', label: 'Night', icon: Moon },
]

/**
 * A suggested schedule for the rest of today: hard tasks in your strong times,
 * easy ones when your energy is usually lower. Only a suggestion: nothing changes
 * unless you choose "Use this order".
 */
export function PlanDay({ onClose }: { onClose: () => void }) {
  const { tasks } = useData()
  const today = useToday()
  const [prefs, setPrefs] = usePrefs()
  const ranking = useRanking()
  // Plan from the moment the dialog opened, or from 9 AM if your day is already over.
  const [now] = useState(() => new Date())
  const late = now.getHours() >= prefs.dayEndHour || now.getHours() < 5
  const from = late ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9) : now
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const ranked = ranking.rank([...overdue, ...dueToday])
  const plan = planDay(ranked, ranking.profile, from, prefs.dayEndHour)
  const knowsEnergy = ranking.profile.strong.length > 0
  const unrated = ranked.filter((r) => !effortOf(r.task)).length

  async function applyOrder() {
    const order = [...plan.items.map((i) => i.task), ...plan.overflow]
    const base = Math.min(...order.map((t) => t.order))
    for (const [i, t] of order.entries()) if (t.order !== base + i) await setTaskOrder(t.id, base + i)
    setPrefs({ todaySort: 'manual' })
    showToast('Today now follows this order')
    onClose()
  }

  return (
    <div className="flex flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {late ? 'Your day is done, so this plans from 9 AM' : 'Suggestion for the rest of today'}
          </p>
          <h2 className="text-xl font-semibold tracking-tight">Order for today</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-text"
        >
          <X className="size-5" />
        </button>
      </div>

      {!prefs.peakTime && (
        <div className="mb-5 rounded-2xl bg-sunken p-4">
          <p className="text-sm font-medium">When do you usually do your best work?</p>
          <p className="mb-3 text-xs text-muted">
            A starting point. Energy check-ins and focus ratings refine it over time.
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {PEAKS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setPrefs({ peakTime: value })}
                className="flex flex-col items-center gap-1 rounded-xl bg-surface px-1 py-2.5 text-xs hover:text-accent"
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {plan.items.length === 0 && plan.overflow.length === 0 ? (
        <p className="rounded-xl bg-sunken px-4 py-3 text-sm text-muted">Nothing due today. Enjoy the space.</p>
      ) : (
        <>
          {knowsEnergy && (
            <p className="mb-3 text-xs text-muted">
              Your strong times: {ranking.profile.strong.map((b) => PEAKS[b].label.toLowerCase()).join(', ')}.{' '}
              {ranking.profile.basis.join(' · ')}.
            </p>
          )}
          <ol className="flex flex-col">
            {plan.items.map((item) => (
              <Row key={item.task.id} item={item} />
            ))}
          </ol>
          {plan.overflow.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm">
              <p className="font-medium text-amber-800 dark:text-amber-300">Doesn't fit before {minutesLabel(prefs.dayEndHour * 60)}</p>
              <ul className="mt-1 text-muted">
                {plan.overflow.map((t) => (
                  <li key={t.id}>
                    {t.title} · {formatMinutes(defaultMinutes(t))}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-4 text-xs text-muted">
            Times use each task's estimate (or a guess from its effort). Tasks with a set time stay put.
            {unrated > 0 && ` Rate effort on ${unrated} more ${unrated === 1 ? 'task' : 'tasks'} for a better match.`}
          </p>
        </>
      )}

      <div className="mt-6 flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
          Close
        </button>
        {plan.items.length > 1 && (
          <button
            type="button"
            onClick={() => void applyOrder()}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text"
          >
            <CalendarClock className="size-4" />
            Use this order
          </button>
        )}
      </div>
    </div>
  )
}

function Row({ item }: { item: PlannedItem }) {
  return (
    <li className="flex gap-3 border-b border-line py-2.5 last:border-0">
      <div className="w-[4.5rem] shrink-0 pt-0.5 text-right text-xs text-muted tabular-nums">{minutesLabel(item.start)}</div>
      <span
        aria-hidden
        className={clsx(
          'w-1 shrink-0 rounded-full',
          item.energy === 'strong' ? 'bg-accent' : item.energy === 'weak' ? 'bg-faint/50' : 'bg-line',
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{item.task.title}</p>
        <p className="text-xs text-muted">
          {formatMinutes(item.end - item.start)}
          {effortOf(item.task) && ` · ${effortOf(item.task)}`} · {item.note}
        </p>
      </div>
    </li>
  )
}
