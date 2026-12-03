import clsx from 'clsx'
import { Coffee, Play } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../hooks/DataContext'
import { suggestFocusMinutes } from '../lib/focusLength'
import { closeFocusStart, useFocusStartTask } from '../lib/focusStart'
import { startFocus } from '../lib/focusTimer'
import { usePrefs } from '../lib/prefs'
import { Sheet } from './Sheet'

const PRESETS = [15, 25, 45, 50, 60, 90]
const POMODORO = 25
const MIN = 1
const MAX = 240

/** "How long?" before focusing on a task: Pomodoro and other lengths, or your own. */
export function FocusStart() {
  const taskId = useFocusStartTask()
  return (
    <Sheet open={!!taskId} onClose={closeFocusStart} label="Start focusing">
      {taskId && <Picker key={taskId} taskId={taskId} />}
    </Sheet>
  )
}

function Picker({ taskId }: { taskId: string }) {
  const { tasks, lists, focusSessions } = useData()
  const [prefs] = usePrefs()
  const task = tasks.find((t) => t.id === taskId)
  const suggestion = suggestFocusMinutes(focusSessions, tasks, task?.listId ?? null, lists)
  const [minutes, setMinutes] = useState(suggestion.minutes)
  const [custom, setCustom] = useState<string | null>(null)

  const lengths = [...new Set([...PRESETS, suggestion.minutes])].sort((a, b) => a - b)
  const customMinutes = custom === null ? null : Number.parseInt(custom, 10)
  const customValid = customMinutes !== null && customMinutes >= MIN && customMinutes <= MAX
  const length = custom !== null ? (customValid ? customMinutes : null) : minutes

  function start() {
    if (length === null) return
    closeFocusStart()
    void startFocus(taskId, length)
  }

  if (!task) return null
  return (
    <div className="p-5">
      <p className="text-xs text-muted">Focus on</p>
      <h2 className="mb-5 font-display text-2xl leading-tight break-words">{task.title}</h2>

      <p className="mb-2 text-sm font-semibold">How long?</p>
      <div role="radiogroup" aria-label="Focus length" className="grid grid-cols-3 gap-2">
        {lengths.map((m) => {
          const active = custom === null && minutes === m
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setMinutes(m)
                setCustom(null)
              }}
              className={clsx(
                'relative flex flex-col items-center rounded-xl px-2 py-2.5 text-sm tabular-nums',
                active ? 'bg-accent font-medium text-accent-text' : 'bg-sunken text-text hover:text-accent',
              )}
            >
              {m} min
              {(m === POMODORO || m === suggestion.minutes) && (
                <span className={clsx('text-[10px]', active ? 'text-accent-text/80' : 'text-muted')}>
                  {m === POMODORO ? (m === suggestion.minutes ? 'Pomodoro · suggested' : 'Pomodoro') : 'Suggested'}
                </span>
              )}
            </button>
          )
        })}
        {custom === null ? (
          <button
            type="button"
            role="radio"
            aria-checked={false}
            onClick={() => setCustom(String(minutes))}
            className="rounded-xl bg-sunken px-2 py-2.5 text-sm text-muted hover:text-text"
          >
            Custom
          </button>
        ) : (
          <label
            className={clsx(
              'flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-sm ring-2',
              customValid ? 'bg-accent-soft ring-accent' : 'bg-sunken ring-rose-400',
            )}
          >
            <input
              type="number"
              inputMode="numeric"
              min={MIN}
              max={MAX}
              value={custom}
              autoFocus
              onFocus={(e) => e.target.select()}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && start()}
              aria-label="Custom length in minutes"
              aria-invalid={!customValid}
              className="w-12 bg-transparent text-right font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-muted">min</span>
          </label>
        )}
      </div>
      <p className={clsx('mt-2 text-xs', custom !== null && !customValid ? 'text-rose-600 dark:text-rose-300' : 'text-muted')}>
        {custom !== null && !customValid ? `Pick between ${MIN} and ${MAX} minutes.` : suggestion.reason}
      </p>

      {prefs.breaks && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-sunken px-3 py-2 text-xs text-muted">
          <Coffee className="size-4 shrink-0" />
          Then a {prefs.breakMinutes} min break, and a {prefs.longBreakMinutes} min one every {prefs.longBreakEvery} rounds.
        </p>
      )}

      <button
        type="button"
        disabled={length === null}
        onClick={start}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-base font-medium text-accent-text disabled:opacity-50"
      >
        <Play className="size-5" />
        {length === null ? 'Start' : `Start ${length} min`}
      </button>
    </div>
  )
}
