import clsx from 'clsx'
import { Coffee } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { FocusSession } from '../db/types'
import {
  type ActiveFocus,
  breakRemainingMs,
  elapsedMs,
  playChime,
  skipFocusFeedback,
  submitFocusFeedback,
  useFocus,
} from '../lib/focusTimer'
import { getPrefs } from '../lib/prefs'
import { clock, useTicker } from '../lib/timerClock'

/**
 * The running focus session outside the Focus page: a small pill that leads back to it,
 * the after-session questions, the time-up chime, and the time left in the tab title.
 */
export function FocusOverlay() {
  const focus = useFocus()
  const { pathname } = useLocation()
  const now = useTicker((focus?.stage === 'running' && !!focus.runningSince) || focus?.stage === 'break')
  useTimeUpChime(focus, now)
  useTabTitle(focus, now)

  if (!focus) return null
  if (focus.stage === 'feedback') return <FeedbackScreen focus={focus} />
  // The Focus page shows the timer itself; everywhere else, a small pill that leads back to it.
  if (pathname === '/focus') return null
  return <FocusPill focus={focus} now={now} />
}

function FocusPill({ focus, now }: { focus: ActiveFocus; now: number }) {
  const navigate = useNavigate()
  const onBreak = focus.stage === 'break'
  const remaining = onBreak ? breakRemainingMs(focus, now) : focus.plannedMinutes * 60_000 - elapsedMs(focus, now)
  return (
    <button
      type="button"
      onClick={() => navigate('/focus')}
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

function Glow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-1/3 left-1/2 size-[90vmax] -translate-x-1/2 rounded-full bg-accent opacity-[0.10] blur-3xl" />
    </div>
  )
}

/** Chimes once when the planned time is reached. */
function useTimeUpChime(focus: ActiveFocus | null, now: number) {
  const chimed = useRef<string | null>(null)
  const onBreak = focus?.stage === 'break'
  const key = focus ? (onBreak ? `${focus.sessionId}:break:${focus.breakStartedAt}:${focus.breakMinutes}` : `${focus.sessionId}:${focus.plannedMinutes}`) : null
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

