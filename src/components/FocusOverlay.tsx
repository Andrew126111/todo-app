import clsx from 'clsx'
import { PipArt } from './PipArt'
import { Check, Coffee, Minimize2, Pause, Play, Plus, Square, Timer } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { FocusSession } from '../db/types'
import { useData } from '../hooks/DataContext'
import {
  type ActiveFocus,
  breakRemainingMs,
  dismissFocus,
  elapsedMs,
  endFocus,
  extendBreak,
  extendFocus,
  isLongBreak,
  pauseFocus,
  playChime,
  resumeFocus,
  setFocusExpanded,
  skipFocusFeedback,
  startNextRound,
  submitFocusFeedback,
  useFocus,
} from '../lib/focusTimer'
import { getPrefs, usePrefs } from '../lib/prefs'
import { completeWithUndo } from '../lib/taskActions'

/** The running focus session: full screen, or a small pill while you look around the app. */
export function FocusOverlay() {
  const focus = useFocus()
  const now = useTicker((focus?.stage === 'running' && !!focus.runningSince) || focus?.stage === 'break')
  useTimeUpChime(focus, now)
  useTabTitle(focus, now)

  if (!focus) return null
  if (focus.stage === 'feedback') return <FeedbackScreen focus={focus} />
  if (focus.stage === 'break') {
    return focus.expanded ? <BreakScreen focus={focus} now={now} /> : <FocusPill focus={focus} now={now} />
  }
  if (!focus.expanded) return <FocusPill focus={focus} now={now} />
  return <TimerScreen focus={focus} now={now} />
}

function TimerScreen({ focus, now }: { focus: ActiveFocus; now: number }) {
  const { tasks } = useData()
  const task = focus.taskId ? tasks.find((t) => t.id === focus.taskId) : undefined
  const elapsed = elapsedMs(focus, now)
  const planned = focus.plannedMinutes * 60_000
  const remaining = planned - elapsed
  const timeUp = remaining <= 0
  const paused = !focus.runningSince
  const ref = useRef<HTMLDivElement>(null)

  // Keyboard: Space pauses/resumes, Escape tucks the timer away.
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('button, input, textarea')) return
      if (e.key === ' ') {
        e.preventDefault()
        if (paused) resumeFocus()
        else pauseFocus()
      }
      if (e.key === 'Escape') setFocusExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused])

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Focus session"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-rail text-white outline-none animate-[fade-in_250ms_ease-out]"
    >
      <Glow />
      <div className="relative flex items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span className="flex items-center gap-2 text-sm text-rail-text">
          <Timer className="size-4" />
          Focus · {focus.plannedMinutes} min
          {(focus.round ?? 1) > 1 && <> · Round {focus.round}</>}
        </span>
        <button
          type="button"
          onClick={() => setFocusExpanded(false)}
          aria-label="Minimize timer"
          title="Minimize (Esc)"
          className="rounded-xl p-2 text-rail-text hover:bg-white/10 hover:text-white"
        >
          <Minimize2 className="size-5" />
        </button>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="mb-8 max-w-xl font-display text-3xl leading-tight break-words md:text-4xl">
          {task?.title ?? 'Free focus'}
        </p>
        <Ring progress={Math.min(elapsed / planned, 1)} paused={paused}>
          <span
            className={clsx('font-display text-6xl tabular-nums md:text-7xl', timeUp && 'text-accent')}
            aria-live="off"
          >
            {timeUp ? `+${clock(-remaining)}` : clock(remaining)}
          </span>
          <span className="mt-1 text-sm text-rail-text" aria-live="polite">
            {timeUp ? "Time's up" : paused ? 'Paused' : 'remaining'}
          </span>
        </Ring>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {timeUp ? (
            <RoundButton onClick={() => extendFocus(5)} label="Add 5 minutes">
              <Plus className="size-5" /> 5 min
            </RoundButton>
          ) : (
            <RoundButton onClick={paused ? resumeFocus : pauseFocus} label={paused ? 'Resume' : 'Pause'}>
              {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
              {paused ? 'Resume' : 'Pause'}
            </RoundButton>
          )}
          <RoundButton onClick={() => void endFocus()} label="End session" primary={timeUp}>
            <Square className="size-4" />
            {timeUp ? 'Finish' : 'End'}
          </RoundButton>
          {task && task.status === 'open' && (
            <RoundButton
              onClick={() => {
                void completeWithUndo(task.id)
                void endFocus({ taskDone: true })
              }}
              label="Mark task done and finish"
            >
              <Check className="size-5" /> Task done
            </RoundButton>
          )}
        </div>
        {!timeUp && elapsed < 60_000 && (
          <p className="mt-4 text-xs text-rail-text">Ending in the first minute discards the session.</p>
        )}
      </div>
    </div>
  )
}

function FocusPill({ focus, now }: { focus: ActiveFocus; now: number }) {
  const onBreak = focus.stage === 'break'
  const remaining = onBreak ? breakRemainingMs(focus, now) : focus.plannedMinutes * 60_000 - elapsedMs(focus, now)
  return (
    <button
      type="button"
      onClick={() => setFocusExpanded(true)}
      aria-label={onBreak ? 'Open break timer' : 'Open focus timer'}
      className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-full bg-rail py-2 pr-4 pl-3 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 md:right-6 md:bottom-6"
    >
      {onBreak ? (
        <Coffee className="size-4 text-accent" />
      ) : (
        <span className={clsx('size-2 rounded-full bg-accent', focus.runningSince && 'animate-pulse')} />
      )}
      <span className="tabular-nums">
        {onBreak && remaining <= 0 ? 'Break over' : remaining > 0 ? clock(remaining) : `+${clock(-remaining)}`}
      </span>
      {onBreak && remaining > 0 && <span className="text-rail-text">break</span>}
      {!onBreak && !focus.runningSince && <span className="text-rail-text">paused</span>}
    </button>
  )
}

type Feedback = NonNullable<FocusSession['feedback']>

function FeedbackScreen({ focus }: { focus: ActiveFocus }) {
  const [feedback, setFeedback] = useState<Feedback>({})
  const minutes = Math.round(focus.elapsedMs / 60_000)
  const completed = focus.outcome === 'completed'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How did it go?"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-rail text-white animate-[fade-in_250ms_ease-out]"
    >
      <Glow />
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
        <p className="text-sm text-rail-text">{completed ? 'Session complete' : 'Session ended early'}</p>
        <h2 className="mt-1 mb-8 font-display text-4xl">{minutes} min of focus</h2>

        <Question label="How focused were you?">
          {([1, 2, 3, 4, 5] as const).map((level) => (
            <Choice
              key={level}
              active={feedback.focus === level}
              onClick={() => setFeedback({ ...feedback, focus: level })}
              label={['Distracted', 'A bit', 'Okay', 'Good', 'Locked in'][level - 1]}
            >
              {level}
            </Choice>
          ))}
        </Question>
        <Question label="The length was…">
          {(
            [
              ['too_short', 'Too short'],
              ['right', 'Just right'],
              ['too_long', 'Too long'],
            ] as const
          ).map(([value, label]) => (
            <Choice
              key={value}
              active={feedback.length === value}
              onClick={() => setFeedback({ ...feedback, length: value })}
              wide
            >
              {label}
            </Choice>
          ))}
        </Question>
        <Question label="Did you make progress?">
          {([true, false] as const).map((value) => (
            <Choice
              key={String(value)}
              active={feedback.progress === value}
              onClick={() => setFeedback({ ...feedback, progress: value })}
              wide
            >
              {value ? 'Yes' : 'Not really'}
            </Choice>
          ))}
        </Question>

        <div className="mt-8 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={skipFocusFeedback}
            className="rounded-xl px-4 py-2.5 text-sm text-rail-text hover:bg-white/10 hover:text-white"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => void submitFocusFeedback(feedback)}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-text"
          >
            Save
          </button>
        </div>
        <p className="mt-6 text-center text-xs text-rail-text">
          Answers help suggest better session lengths. Turn these questions off in Settings.
        </p>
      </div>
    </div>
  )
}

/** A Pomodoro-style break after a finished session, then the next round. */
function BreakScreen({ focus, now }: { focus: ActiveFocus; now: number }) {
  const { tasks } = useData()
  const [prefs] = usePrefs()
  const task = focus.taskId ? tasks.find((t) => t.id === focus.taskId) : undefined
  const nextTaskId = task && task.status === 'open' && !task.deletedAt ? task.id : null
  const planned = (focus.breakMinutes ?? 5) * 60_000
  const remaining = breakRemainingMs(focus, now)
  const over = remaining <= 0
  const round = focus.round ?? 1
  const every = prefs.longBreakEvery
  const nextIsLongBreak = isLongBreak(round + 1, every)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Break"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-rail text-white animate-[fade-in_250ms_ease-out]"
    >
      <Glow />
      <div className="relative flex items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span className="flex items-center gap-2 text-sm text-rail-text">
          <Coffee className="size-4" />
          {focus.longBreak ? 'Long break' : 'Break'} · {focus.breakMinutes} min
        </span>
        <button
          type="button"
          onClick={() => setFocusExpanded(false)}
          aria-label="Minimize timer"
          className="rounded-xl p-2 text-rail-text hover:bg-white/10 hover:text-white"
        >
          <Minimize2 className="size-5" />
        </button>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
        <PipArt pose={over ? 'wave' : 'sleep'} size={64} breathe className="mb-3" />
        <p className="mb-2 font-display text-3xl leading-tight md:text-4xl">
          {over ? 'Break’s over' : focus.longBreak ? 'Nice work. Take a real rest.' : 'Round done. Take a breather.'}
        </p>
        <p className="mb-8 text-sm text-rail-text">
          {over
            ? nextTaskId
              ? `Ready for another round on “${task!.title}”?`
              : 'Ready for another round?'
            : focus.longBreak
              ? 'Get up, get some water, look at something far away.'
              : 'Stand up, stretch, rest your eyes.'}
        </p>
        <Ring progress={Math.min(1 - Math.max(remaining, 0) / planned, 1)} paused={false}>
          <span className={clsx('font-display text-6xl tabular-nums md:text-7xl', over && 'text-accent')}>
            {over ? '0:00' : clock(remaining)}
          </span>
          <span className="mt-1 text-sm text-rail-text">{over ? 'time to focus' : 'break left'}</span>
        </Ring>

        <RoundDots round={round} every={every} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <RoundButton onClick={() => void startNextRound(nextTaskId)} label={`Start round ${round + 1}`} primary={over}>
            <Play className="size-5" />
            {over ? `Start round ${round + 1}` : 'Skip break'}
          </RoundButton>
          {over && (
            <RoundButton onClick={() => extendBreak(5)} label="5 more minutes of break">
              <Plus className="size-5" /> 5 min
            </RoundButton>
          )}
          <RoundButton onClick={dismissFocus} label="Done for now">
            <Square className="size-4" />
            Done for now
          </RoundButton>
        </div>
        <p className="mt-4 text-xs text-rail-text">
          Next round: {focus.plannedMinutes} min
          {nextIsLongBreak && `, then a ${prefs.longBreakMinutes} min break`}
        </p>
      </div>
    </div>
  )
}

/** Rounds done in the current set (a long break after every `every`). */
function RoundDots({ round, every }: { round: number; every: number }) {
  if (every < 2) return null
  const done = ((round - 1) % every) + 1
  return (
    <div className="mt-6 flex items-center gap-2" role="img" aria-label={`${done} of ${every} rounds before a long break`}>
      {Array.from({ length: every }, (_, i) => (
        <span key={i} className={clsx('size-2 rounded-full', i < done ? 'bg-accent' : 'bg-white/15')} />
      ))}
    </div>
  )
}

// ---------- pieces ----------

function Question({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="mb-6">
      <legend className="mb-2.5 text-sm font-medium">{label}</legend>
      <div className="flex gap-2">{children}</div>
    </fieldset>
  )
}

function Choice({
  active,
  onClick,
  children,
  label,
  wide,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  label?: string
  wide?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={clsx(
        'flex-1 rounded-xl py-2.5 text-sm transition-colors',
        !wide && 'tabular-nums',
        active ? 'bg-accent font-medium text-accent-text' : 'bg-white/8 text-white/80 hover:bg-white/15',
      )}
    >
      {children}
    </button>
  )
}

function RoundButton({
  onClick,
  label,
  primary,
  children,
}: {
  onClick: () => void
  label: string
  primary?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={clsx(
        'flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-medium transition-transform active:scale-95',
        primary ? 'bg-accent text-accent-text' : 'bg-white/10 text-white hover:bg-white/15',
      )}
    >
      {children}
    </button>
  )
}

function Ring({ progress, paused, children }: { progress: number; paused: boolean; children: ReactNode }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <div className="relative flex size-72 items-center justify-center md:size-80">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="white" strokeOpacity="0.08" strokeWidth="2.5" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--app-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${progress * c} ${c}`}
          className={clsx('transition-[stroke-dasharray] duration-1000 ease-linear', paused && 'opacity-50')}
        />
      </svg>
      <div className="relative flex flex-col items-center">{children}</div>
    </div>
  )
}

function Glow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-1/3 left-1/2 size-[90vmax] -translate-x-1/2 rounded-full bg-accent opacity-[0.10] blur-3xl" />
    </div>
  )
}

/** 754_000 ms → "12:34" */
function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`
}

/** Re-renders every second while the timer runs. */
function useTicker(running: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [running])
  return now
}

/** Chimes once when the planned time is reached. */
function useTimeUpChime(focus: ActiveFocus | null, now: number) {
  const chimed = useRef<string | null>(null)
  const onBreak = focus?.stage === 'break'
  const key = focus ? (onBreak ? `${focus.sessionId}:break:${focus.breakMinutes}` : `${focus.sessionId}:${focus.plannedMinutes}`) : null
  const timeUp =
    !!focus &&
    (onBreak
      ? breakRemainingMs(focus, now) <= 0
      : focus.stage === 'running' && elapsedMs(focus, now) >= focus.plannedMinutes * 60_000)
  useEffect(() => {
    if (!timeUp || !key || chimed.current === key) return
    chimed.current = key
    if (getPrefs().focusSound) playChime()
  }, [timeUp, key])
}

/** Shows the time left in the browser tab while focusing. */
function useTabTitle(focus: ActiveFocus | null, now: number) {
  const label =
    focus?.stage === 'running'
      ? (() => {
          const remaining = focus.plannedMinutes * 60_000 - elapsedMs(focus, now)
          return `${remaining > 0 ? clock(remaining) : `+${clock(-remaining)}`} · Focus`
        })()
      : focus?.stage === 'break'
        ? (() => {
            const remaining = breakRemainingMs(focus, now)
            return remaining > 0 ? `${clock(remaining)} · Break` : 'Break’s over'
          })()
        : null
  useEffect(() => {
    if (!label) return
    const original = document.title
    document.title = label
    return () => {
      document.title = original
    }
  }, [label])
}

