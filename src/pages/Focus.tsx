import clsx from 'clsx'
import { Check, Pause, Play, Plus, RotateCcw, SkipForward, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { PipArt } from '../components/PipArt'
import { todayTasks } from '../db/selectors'
import type { Task } from '../db/types'
import { useData } from '../hooks/DataContext'
import { addDays, formatDueDate, formatMinutes, fromISODate, toISODate } from '../lib/dates'
import { suggestFocusMinutes } from '../lib/focusLength'
import {
  breakRemainingMs,
  cancelFocus,
  dismissFocus,
  elapsedMs,
  endFocus,
  extendFocus,
  nextRoundNumber,
  pauseFocus,
  resumeFocus,
  startBreak,
  startFocus,
  startNextRound,
  useFocus,
} from '../lib/focusTimer'
import { usePrefs } from '../lib/prefs'
import { rankTasks } from '../lib/priority'
import { completeWithUndo } from '../lib/taskActions'
import { clock, useTicker } from '../lib/timerClock'
import { useToday } from '../lib/useToday'

type Mode = 'focus' | 'short' | 'long'

const MODES: [Mode, string][] = [
  ['focus', 'Focus'],
  ['short', 'Short break'],
  ['long', 'Long break'],
]

/** Focus and break lengths, in minutes. */
const PRESETS: [number, number][] = [
  [25, 5],
  [50, 10],
  [52, 17],
  [45, 15],
]

/**
 * A Pomodoro timer that's ready the moment you open it: a big clock and one Start button.
 * Picking a task is optional. Breaks follow on their own, or start one by hand.
 */
export function Focus() {
  return (
    <Page title="Focus" subtitle="One task, one timer.">
      <FocusTimer />
      <History />
    </Page>
  )
}

function FocusTimer() {
  const focus = useFocus()
  const [prefs, setPrefs] = usePrefs()
  const { tasks, lists, focusSessions } = useData()
  const [params] = useSearchParams()
  const [picked, setPicked] = useState<string | null>(() => params.get('for'))
  const [idleMode, setIdleMode] = useState<Mode>('focus')
  const [customOpen, setCustomOpen] = useState(false)

  // A Focus button elsewhere in the app opens this page with its task picked.
  const forParam = params.get('for')
  const [lastFor, setLastFor] = useState(forParam)
  if (forParam !== lastFor) {
    setLastFor(forParam)
    if (forParam) setPicked(forParam)
  }

  const running = focus?.stage === 'running'
  const onBreak = focus?.stage === 'break'
  const now = useTicker((running && !!focus.runningSince) || onBreak)
  const mode: Mode = running ? 'focus' : onBreak ? (focus.longBreak ? 'long' : 'short') : idleMode
  const taskId = running || onBreak ? focus.taskId : picked
  const task = taskId ? tasks.find((t) => t.id === taskId) : undefined

  const lengthFor = (m: Mode) => (m === 'focus' ? prefs.focusMinutes : m === 'short' ? prefs.breakMinutes : prefs.longBreakMinutes)

  // What the big clock shows.
  let ms = lengthFor(mode) * 60_000
  let over = false
  if (running) {
    const left = focus.plannedMinutes * 60_000 - elapsedMs(focus, now)
    over = left <= 0
    ms = Math.abs(left)
  } else if (onBreak) {
    const left = breakRemainingMs(focus, now)
    over = left <= 0
    ms = Math.max(left, 0)
  }
  const paused = running && !focus.runningSince
  const total = running ? focus.plannedMinutes * 60_000 : onBreak ? (focus.breakMinutes ?? 0) * 60_000 : 0
  const progress = total ? Math.min(1, 1 - (over ? 0 : ms) / total) : 0

  const round = running || onBreak ? Math.max(focus.round ?? 1, 1) : nextRoundNumber()
  const every = prefs.longBreakEvery
  const roundInSet = ((round - 1) % every) + 1

  function primary() {
    if (running) {
      if (over) void endFocus()
      else if (paused) resumeFocus()
      else pauseFocus()
    } else if (onBreak) {
      void startNextRound(task && task.status === 'open' ? task.id : null)
    } else if (mode === 'focus') {
      void startFocus(picked, prefs.focusMinutes)
    } else {
      startBreak(mode === 'long', prefs.focusMinutes)
      // After the break, the timer is ready to focus again.
      setIdleMode('focus')
    }
  }

  function skip() {
    if (running) void endFocus()
    else if (onBreak) {
      dismissFocus()
      setIdleMode('focus')
    } else setIdleMode(mode === 'focus' ? 'short' : 'focus')
  }

  function reset() {
    if (running) void cancelFocus()
    else if (onBreak) {
      dismissFocus()
      setIdleMode('focus')
    }
  }

  // Space starts and pauses, like most timers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || (e.target instanceof HTMLElement && e.target.closest('button, input, select, textarea'))) return
      e.preventDefault()
      primary()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const primaryLabel = running
    ? over
      ? 'Finish'
      : paused
        ? 'Resume'
        : 'Pause'
    : onBreak
      ? focus.sessionId
        ? `Start round ${round + 1}`
        : 'Start focus'
      : 'Start'
  const suggestion = suggestFocusMinutes(focusSessions, tasks, task?.listId ?? null, lists)
  const presetActive = (f: number, b: number) => prefs.focusMinutes === f && prefs.breakMinutes === b
  const usingPreset = PRESETS.some(([f, b]) => presetActive(f, b))

  return (
    <section aria-label="Timer" className="mb-12 flex flex-col items-center text-center" data-tour="focus">
      <div role="radiogroup" aria-label="Timer mode" className="flex gap-0.5 rounded-xl bg-sunken p-0.5">
        {MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            disabled={(running || onBreak) && mode !== value}
            onClick={() => setIdleMode(value)}
            className={clsx(
              'rounded-lg px-3.5 py-1.5 text-sm disabled:opacity-40',
              mode === value ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        role="timer"
        aria-label={`${MODES.find(([m]) => m === mode)![1]}, ${clock(ms)} ${over ? 'over' : 'left'}`}
        className={clsx(
          'mt-6 font-display leading-none tabular-nums tracking-tight transition-opacity',
          'text-[88px] sm:text-[128px]',
          over && 'text-accent',
          paused && 'opacity-50',
        )}
      >
        {over && running ? '+' : ''}
        {clock(ms)}
      </div>
      <div aria-hidden className="mt-4 h-1.5 w-56 overflow-hidden rounded-full bg-sunken">
        <div className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted">
        {onBreak
          ? over
            ? 'Break’s over. Ready for the next round?'
            : focus.longBreak
              ? 'Long break. Get up, get some water.'
              : 'Short break. Stand up and stretch.'
          : over && running
            ? 'Time’s up. Finish, or keep going.'
            : paused
              ? 'Paused'
              : `Round ${roundInSet} of ${every}`}
      </p>

      {/* What you're working on: optional. */}
      <div className="mt-5 w-full max-w-sm">
        {running || onBreak ? (
          task && (
            <div className="flex items-center gap-2 rounded-xl bg-sunken px-3.5 py-2.5 text-left text-sm">
              <span className="min-w-0 flex-1 truncate">
                <span className="text-muted">{onBreak ? 'Next up: ' : 'Working on: '}</span>
                {task.title}
              </span>
              {running && task.status === 'open' && (
                <button
                  type="button"
                  onClick={() => {
                    void endFocus({ taskDone: true })
                    void completeWithUndo(task.id)
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
                >
                  <Check className="size-3.5" /> Done
                </button>
              )}
            </div>
          )
        ) : (
          <TaskPicker value={picked} onChange={setPicked} />
        )}
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={reset}
          disabled={!running && !onBreak}
          aria-label="Reset timer"
          title="Reset"
          className="rounded-full p-3 text-muted hover:bg-sunken hover:text-text disabled:opacity-30"
        >
          <RotateCcw className="size-5" />
        </button>
        <button
          type="button"
          onClick={primary}
          className="flex min-w-36 items-center justify-center gap-2 rounded-full bg-accent px-8 py-3.5 text-lg font-medium text-accent-text shadow-sm transition-transform active:scale-95"
        >
          {running && !over && !paused ? <Pause className="size-5" /> : over && running ? <Check className="size-5" /> : <Play className="size-5" />}
          {primaryLabel}
        </button>
        <button
          type="button"
          onClick={skip}
          aria-label={running ? 'End this session' : onBreak ? 'Skip break' : mode === 'focus' ? 'Switch to a break' : 'Switch to focus'}
          title={running ? 'End session' : onBreak ? 'Skip break' : 'Next timer'}
          className="rounded-full p-3 text-muted hover:bg-sunken hover:text-text"
        >
          <SkipForward className="size-5" />
        </button>
      </div>
      {running && over && (
        <button
          type="button"
          onClick={() => extendFocus(5)}
          className="mt-3 flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-sunken hover:text-text"
        >
          <Plus className="size-4" /> 5 more minutes
        </button>
      )}

      {!running && !onBreak && (
        <div className="mt-7 flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm">
            <span className="mr-1 text-muted">Presets:</span>
            {PRESETS.map(([f, b]) => (
              <button
                key={f}
                type="button"
                aria-pressed={presetActive(f, b)}
                aria-label={`${f} min focus, ${b} min break`}
                onClick={() => {
                  setPrefs({ focusMinutes: f, breakMinutes: b })
                  setCustomOpen(false)
                }}
                className={clsx(
                  'rounded-full border px-3 py-1 tabular-nums',
                  presetActive(f, b) ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted hover:text-text',
                )}
              >
                {f} / {b}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={customOpen || !usingPreset}
              onClick={() => setCustomOpen(!customOpen)}
              className={clsx(
                'rounded-full border px-3 py-1',
                customOpen || !usingPreset ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line text-muted hover:text-text',
              )}
            >
              Custom
            </button>
          </div>
          {(customOpen || !usingPreset) && (
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
              <MinutesInput label="Focus" value={prefs.focusMinutes} onChange={(focusMinutes) => setPrefs({ focusMinutes })} />
              <MinutesInput label="Break" value={prefs.breakMinutes} onChange={(breakMinutes) => setPrefs({ breakMinutes })} />
              <MinutesInput
                label="Long break"
                value={prefs.longBreakMinutes}
                onChange={(longBreakMinutes) => setPrefs({ longBreakMinutes })}
              />
            </div>
          )}
          {suggestion.basedOn > 0 && suggestion.minutes !== prefs.focusMinutes && (
            <p className="text-xs text-muted">
              From your sessions, {suggestion.minutes} min tends to work well for you.{' '}
              <button type="button" onClick={() => setPrefs({ focusMinutes: suggestion.minutes })} className="text-accent hover:underline">
                Use {suggestion.minutes} min
              </button>
            </p>
          )}
        </div>
      )}

      {onBreak && <PipArt pose={over ? 'wave' : 'sleep'} size={56} breathe className="mt-6" />}
    </section>
  )
}

function MinutesInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value))
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={240}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const n = Number.parseInt(e.target.value, 10)
          if (n >= 1 && n <= 240) onChange(n)
        }}
        aria-label={`${label} minutes`}
        className="w-14 rounded-lg bg-sunken px-2 py-1 text-center tabular-nums outline-none focus:ring-2 focus:ring-accent/40"
      />
      <span className="text-muted">min</span>
    </label>
  )
}

/** "What are you working on?": every open task, grouped by when it's due. Optional. */
function TaskPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { tasks, postponeCounts } = useData()
  const today = useToday()
  const open = tasks.filter((t) => t.status === 'open' && !t.deletedAt && !t.parentId)
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const ranked = rankTasks([...overdue, ...dueToday], { tasks, today, postponeCounts }).map((r) => r.task)
  const weekAhead = toISODate(addDays(fromISODate(today), 7))
  const byDate = (a: Task, b: Task) => a.dueDate!.localeCompare(b.dueDate!) || a.order - b.order
  const groups: [string, Task[]][] = [
    ['Today', ranked],
    ['Next 7 days', open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= weekAhead).sort(byDate)],
    ['Later', open.filter((t) => t.dueDate && t.dueDate > weekAhead).sort(byDate)],
    ['No date', open.filter((t) => !t.dueDate)],
  ]
  const label = (t: Task) =>
    `${t.title}${t.dueDate && t.dueDate !== today ? ` · ${formatDueDate(t.dueDate, today)}` : ''}${t.estimateMinutes ? ` · ~${formatMinutes(t.estimateMinutes)}` : ''}`

  return (
    <select
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      aria-label="What are you working on? (optional)"
      className={clsx(
        'w-full rounded-xl bg-sunken px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent/40',
        !value && 'text-muted',
      )}
    >
      <option value="">What are you working on? (optional)</option>
      {groups
        .filter(([, list]) => list.length > 0)
        .map(([group, list]) => (
          <optgroup key={group} label={group}>
            {list.map((t) => (
              <option key={t.id} value={t.id}>
                {label(t)}
              </option>
            ))}
          </optgroup>
        ))}
    </select>
  )
}

function History() {
  const { focusSessions, tasks } = useData()
  const today = useToday()
  const ended = focusSessions.filter((s) => s.endedAt).reverse()
  const titles = new Map(tasks.map((t) => [t.id, t.title]))
  const todayMinutes = sumMinutes(ended.filter((s) => toISODate(new Date(s.startedAt)) === today))
  const weekAgo = toISODate(addDays(fromISODate(today), -6))
  const weekMinutes = sumMinutes(ended.filter((s) => toISODate(new Date(s.startedAt)) >= weekAgo))

  if (!ended.length) {
    return (
      <EmptyState icon={Timer} title="No sessions yet">
        Each session is saved here. Over time the app learns how long you focus best.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Today" value={todayMinutes ? formatMinutes(todayMinutes) : '0 min'} />
        <Stat label="Last 7 days" value={weekMinutes ? formatMinutes(weekMinutes) : '0 min'} />
      </div>
      <h2 className="mb-2.5 px-1 text-sm font-semibold">Recent sessions</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface dark:bg-surface/70">
        {ended.slice(0, 12).map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <span
              className={clsx(
                'size-2 shrink-0 rounded-full',
                s.outcome === 'completed' ? 'bg-emerald-500' : 'bg-faint',
              )}
              title={s.outcome === 'completed' ? 'Completed' : 'Ended early'}
            />
            <span className="min-w-0 flex-1 truncate">{(s.taskId && titles.get(s.taskId)) || 'Free focus'}</span>
            <span className="shrink-0 text-muted tabular-nums">
              {Math.max(1, Math.round(s.activeSeconds / 60))} / {s.plannedMinutes} min
            </span>
            <span className="hidden w-20 shrink-0 text-right text-xs text-faint sm:block">
              {new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3 dark:bg-surface/70">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 font-display text-2xl">{value}</p>
    </div>
  )
}

function sumMinutes(sessions: { activeSeconds: number }[]): number {
  return Math.round(sessions.reduce((sum, s) => sum + s.activeSeconds, 0) / 60)
}
