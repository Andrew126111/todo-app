import clsx from 'clsx'
import { Check, Pause, Play, Plus, RotateCcw, SkipForward, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { FocusScene } from '../components/FocusScene'
import { FocusTaskPicker } from '../components/FocusTaskPicker'
import { FOCUS_BACKGROUNDS } from '../lib/focusScenes'
import { Pip } from '../components/Pip'
import { PipArt } from '../components/PipArt'
import { SkyHeader } from '../components/Sky'
import { useData } from '../hooks/DataContext'
import { addDays, formatMinutes, fromISODate, toISODate } from '../lib/dates'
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
  const [{ focusBg, pip }] = usePrefs()
  if (focusBg === 'none') {
    return (
      <Page title="Focus" subtitle="One task, one timer.">
        <FocusTimer />
        <History />
      </Page>
    )
  }
  // The sky banner stays on top; below it the scene fills the page around the timer,
  // and your history sits on a sheet further down.
  return (
    <>
      <SkyHeader title="Focus" subtitle="One task, one timer." />
      <div className="relative -mt-7">
        {pip && <Pip />}
        <div className="relative overflow-hidden rounded-t-[28px]">
          <FocusScene scene={focusBg} />
          <div className="relative flex min-h-[calc(100dvh-7.5rem)] flex-col justify-center px-5 pt-10 pb-28 md:min-h-[calc(100dvh-8.5rem)] md:px-10 md:pb-16">
            <div className="mx-auto w-full max-w-xl">
              <FocusTimer />
            </div>
          </div>
        </div>
      </div>
      <div className="relative -mt-7 rounded-t-[28px] bg-bg px-5 pt-7 pb-32 md:px-10 md:pb-16">
        <div className="mx-auto max-w-5xl">
          <History />
        </div>
      </div>
    </>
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
  const onScene = prefs.focusBg !== 'none'
  const chip = (active: boolean) =>
    onScene
      ? active
        ? 'border-white bg-white font-medium text-[#1b1d33] [text-shadow:none]'
        : 'border-white/35 bg-white/10 text-white/85 backdrop-blur-sm hover:bg-white/20'
      : active
        ? 'border-accent bg-accent-soft font-medium text-accent'
        : 'border-line text-muted hover:text-text'

  return (
    <section
      aria-label="Timer"
      className={clsx('flex flex-col items-center text-center', onScene ? 'text-white' : 'mb-12')}
      data-tour="focus"
    >
      <div className="w-full">
      <div className={clsx('relative flex flex-col items-center', onScene && '[text-shadow:0_1px_10px_rgba(0,0,0,0.3)]')}>
      <div
        role="radiogroup"
        aria-label="Timer mode"
        className={clsx('flex gap-0.5 rounded-xl p-0.5', onScene ? 'bg-white/10 backdrop-blur-sm' : 'bg-sunken')}
      >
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
              mode === value
                ? onScene
                  ? 'bg-white font-medium text-[#1b1d33] shadow-sm'
                  : 'bg-surface font-medium shadow-sm'
                : onScene
                  ? 'text-white/75 hover:text-white'
                  : 'text-muted hover:text-text',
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
          onScene ? 'text-[96px] sm:text-[150px]' : 'text-[88px] sm:text-[128px]',
          over && (onScene ? 'text-[#ffd59a]' : 'text-accent'),
          paused && 'opacity-50',
          onScene && 'drop-shadow-[0_2px_12px_rgba(0,0,0,0.25)]',
        )}
      >
        {over && running ? '+' : ''}
        {clock(ms)}
      </div>
      <div aria-hidden className={clsx('mt-4 h-1.5 w-56 overflow-hidden rounded-full', onScene ? 'bg-white/20' : 'bg-sunken')}>
        <div
          className={clsx('h-full rounded-full transition-[width] duration-1000 ease-linear', onScene ? 'bg-white' : 'bg-accent')}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <p className={clsx('mt-3 text-sm', onScene ? 'text-white/80' : 'text-muted')}>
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
            <div
              className={clsx(
                'flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm',
                onScene ? 'bg-white/10 backdrop-blur-sm' : 'bg-sunken',
              )}
            >
              <span className="min-w-0 flex-1 truncate">
                <span className={onScene ? 'text-white/70' : 'text-muted'}>{onBreak ? 'Next up: ' : 'Working on: '}</span>
                {task.title}
              </span>
              {running && task.status === 'open' && (
                <button
                  type="button"
                  onClick={() => {
                    void endFocus({ taskDone: true })
                    void completeWithUndo(task.id)
                  }}
                  className={clsx(
                    'flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium',
                    onScene ? 'text-white hover:bg-white/15' : 'text-accent hover:bg-accent-soft',
                  )}
                >
                  <Check className="size-3.5" /> Done
                </button>
              )}
            </div>
          )
        ) : (
          <FocusTaskPicker value={picked} onChange={setPicked} onScene={onScene} />
        )}
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={reset}
          disabled={!running && !onBreak}
          aria-label="Reset timer"
          title="Reset"
          className={clsx(
            'rounded-full p-3 disabled:opacity-30',
            onScene ? 'text-white/80 hover:bg-white/15 hover:text-white' : 'text-muted hover:bg-sunken hover:text-text',
          )}
        >
          <RotateCcw className="size-5" />
        </button>
        <button
          type="button"
          onClick={primary}
          className={clsx(
            'flex min-w-36 items-center justify-center gap-2 rounded-full px-8 py-3.5 text-lg font-medium shadow-sm transition-transform active:scale-95',
            onScene ? 'bg-white text-[#1b1d33]' : 'bg-accent text-accent-text',
          )}
        >
          {running && !over && !paused ? <Pause className="size-5" /> : over && running ? <Check className="size-5" /> : <Play className="size-5" />}
          {primaryLabel}
        </button>
        <button
          type="button"
          onClick={skip}
          aria-label={running ? 'End this session' : onBreak ? 'Skip break' : mode === 'focus' ? 'Switch to a break' : 'Switch to focus'}
          title={running ? 'End session' : onBreak ? 'Skip break' : 'Next timer'}
          className={clsx(
            'rounded-full p-3',
            onScene ? 'text-white/80 hover:bg-white/15 hover:text-white' : 'text-muted hover:bg-sunken hover:text-text',
          )}
        >
          <SkipForward className="size-5" />
        </button>
      </div>
      {running && over && (
        <button
          type="button"
          onClick={() => extendFocus(5)}
          className={clsx(
            'mt-3 flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm',
            onScene ? 'text-white/80 hover:bg-white/15' : 'text-muted hover:bg-sunken hover:text-text',
          )}
        >
          <Plus className="size-4" /> 5 more minutes
        </button>
      )}
      {onBreak && <PipArt pose={over ? 'wave' : 'sleep'} size={56} breathe className="mt-6" />}
      </div>
      </div>

      {!running && !onBreak && (
        <div className="mt-7 flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm">
            <span className={clsx('mr-1', onScene ? 'text-white/75' : 'text-muted')}>Presets:</span>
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
                  chip(presetActive(f, b)),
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
                chip(customOpen || !usingPreset),
              )}
            >
              Custom
            </button>
          </div>
          {(customOpen || !usingPreset) && (
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
              <MinutesInput onScene={onScene} label="Focus" value={prefs.focusMinutes} onChange={(focusMinutes) => setPrefs({ focusMinutes })} />
              <MinutesInput onScene={onScene} label="Break" value={prefs.breakMinutes} onChange={(breakMinutes) => setPrefs({ breakMinutes })} />
              <MinutesInput
                onScene={onScene}
                label="Long break"
                value={prefs.longBreakMinutes}
                onChange={(longBreakMinutes) => setPrefs({ longBreakMinutes })}
              />
            </div>
          )}
          {suggestion.basedOn > 0 && suggestion.minutes !== prefs.focusMinutes && (
            <p className={clsx('text-xs', onScene ? 'text-white/75' : 'text-muted')}>
              From your sessions, {suggestion.minutes} min tends to work well for you.{' '}
              <button type="button" onClick={() => setPrefs({ focusMinutes: suggestion.minutes })} className={clsx('hover:underline', onScene ? 'font-medium text-white' : 'text-accent')}>
                Use {suggestion.minutes} min
              </button>
            </p>
          )}
        </div>
      )}

      {/* Background behind the timer. */}
      <div role="radiogroup" aria-label="Timer background" className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm">
        <span className={clsx('mr-1', onScene ? 'text-white/75' : 'text-muted')}>Background:</span>
        {FOCUS_BACKGROUNDS.map(({ value, label, swatch }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={prefs.focusBg === value}
            aria-label={label}
            title={label}
            onClick={() => setPrefs({ focusBg: value })}
            className={clsx(
              'size-8 rounded-full ring-offset-2 transition-transform hover:scale-110',
              onScene ? 'ring-offset-transparent' : 'ring-offset-bg',
              prefs.focusBg === value ? (onScene ? 'ring-2 ring-white' : 'ring-2 ring-accent') : onScene ? 'ring-1 ring-white/40' : 'ring-1 ring-line',
            )}
            style={{ background: swatch }}
          />
        ))}
      </div>
    </section>
  )
}

function MinutesInput({
  label,
  value,
  onChange,
  onScene = false,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  onScene?: boolean
}) {
  const [text, setText] = useState(String(value))
  return (
    <label className="flex items-center gap-1.5">
      <span className={onScene ? 'text-white/80' : 'text-muted'}>{label}</span>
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
        className={clsx(
          'w-14 rounded-lg px-2 py-1 text-center tabular-nums outline-none focus:ring-2',
          onScene ? 'bg-white/15 text-white focus:ring-white/50' : 'bg-sunken focus:ring-accent/40',
        )}
      />
      <span className={onScene ? 'text-white/80' : 'text-muted'}>min</span>
    </label>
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
