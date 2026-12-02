import clsx from 'clsx'
import { ArrowRight, CornerDownLeft, Moon, Sparkles, Sun, Sunrise, Sunset, Timer, Zap } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Link } from 'react-router'
import { createTask } from '../db/tasks'
import { toNewTask, useParsedInput } from '../hooks/useParsedInput'
import type { PeakTime } from '../lib/prefs'
import { usePrefs } from '../lib/prefs'
import { PipArt } from './PipArt'
import { ParsedPreview, SmartInput } from './SmartInput'

const EXAMPLES = ['Call mom tomorrow 6pm', 'History essay fri !1 ~2h', 'Gym every mon and thu']

const PEAKS: { value: PeakTime; label: string; icon: typeof Sun }[] = [
  { value: 'morning', label: 'Morning', icon: Sunrise },
  { value: 'afternoon', label: 'Afternoon', icon: Sun },
  { value: 'evening', label: 'Evening', icon: Sunset },
  { value: 'night', label: 'Night', icon: Moon },
]

/** First run: what the app does, how to add a task by typing naturally, and when you focus best. */
export function Welcome({ onDone, onTour }: { onDone: () => void; onTour: () => void }) {
  const [step, setStep] = useState(0)
  const steps = [<Intro key="intro" />, <TryIt key="try" />, <PeakStep key="peak" onDone={onDone} />]
  const last = step === steps.length - 1

  return (
    <div className="flex flex-col p-6">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`} role="img">
          {steps.map((_, i) => (
            <span key={i} className={clsx('h-1.5 rounded-full transition-all', i === step ? 'w-6 bg-accent' : 'w-1.5 bg-line')} />
          ))}
        </div>
        {!last && (
          <button type="button" onClick={onDone} className="text-sm text-muted hover:text-text">
            Skip
          </button>
        )}
      </div>

      <div key={step} className="min-h-72 animate-[fade-in_200ms_ease-out]">
        {steps[step]}
      </div>

      <button
        type="button"
        onClick={() => (last ? onTour() : setStep(step + 1))}
        className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-accent py-3 font-medium text-accent-text"
      >
        {last ? 'Show me around' : 'Next'}
        <ArrowRight className="size-4" />
      </button>
      {last && (
        <button type="button" onClick={onDone} className="mt-2 py-2 text-sm text-muted hover:text-text">
          Skip the tour, I’ll explore
        </button>
      )}
    </div>
  )
}

function Intro() {
  const [prefs, setPrefs] = usePrefs()
  return (
    <>
      <PipArt pose="wave" size={72} breathe className="mb-3" />
      <h2 className="font-display text-4xl leading-tight">Welcome to Doable</h2>
      <p className="mt-2 mb-4 text-muted">
        I’m Pip. This is a calm place for everything on your mind, and I’ll help you do it one thing at a time.
      </p>
      <label className="mb-6 flex flex-col gap-1">
        <span className="text-sm font-medium">What should we call you?</span>
        <input
          value={prefs.name}
          maxLength={40}
          autoComplete="given-name"
          placeholder="Your name (optional)"
          onChange={(e) => setPrefs({ name: e.target.value })}
          className="rounded-xl bg-sunken px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-accent/40"
        />
      </label>
      <ul className="flex flex-col gap-4">
        <Point icon={<Zap className="size-4" />} title="Get it out of your head">
          Tap + (or press N) and type. Sort it out later.
        </Point>
        <Point icon={<Sun className="size-4" />} title="See just today">
          Today shows what's due and the one thing to do next.
        </Point>
        <Point icon={<Timer className="size-4" />} title="Focus, then rest">
          A timer for one task, with breaks in between.
        </Point>
      </ul>
    </>
  )
}

function TryIt() {
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const parsed = useParsedInput(text)
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit() {
    if (!parsed.title) return
    const task = toNewTask(parsed, {})
    setText('')
    setAdded((a) => [task.title, ...a].slice(0, 3))
    await createTask(task)
    inputRef.current?.focus()
  }

  return (
    <>
      <h2 className="font-display text-4xl leading-tight">Just type it</h2>
      <p className="mt-2 mb-5 text-muted">
        Dates, times, repeats and priority are picked up as you type. Try one, or tap an example.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="rounded-xl bg-sunken px-3.5 py-3 focus-within:ring-2 focus-within:ring-accent/40"
      >
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <SmartInput inputRef={inputRef} value={text} onChange={setText} parsed={parsed} placeholder="Add your first task" />
          </div>
          <button
            type="submit"
            disabled={!parsed.title}
            aria-label="Add task"
            className="rounded-lg bg-accent p-1.5 text-accent-text disabled:opacity-40"
          >
            <CornerDownLeft className="size-4" />
          </button>
        </div>
        <ParsedPreview parsed={parsed} className="mt-2.5" />
      </form>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setText(example)
              inputRef.current?.focus()
            }}
            className="rounded-full bg-accent-soft px-3 py-1 text-xs text-accent"
          >
            {example}
          </button>
        ))}
      </div>
      {added.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 text-sm text-muted" aria-live="polite">
          {added.map((title, i) => (
            <li key={`${title}-${i}`} className="truncate">
              ✓ Added “{title}”
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function PeakStep({ onDone }: { onDone: () => void }) {
  const [prefs, setPrefs] = usePrefs()
  return (
    <>
      <h2 className="font-display text-4xl leading-tight">When do you focus best?</h2>
      <p className="mt-2 mb-5 text-muted">
        Plan my day puts hard tasks in your best hours. It learns from your focus sessions too.
      </p>
      <div role="radiogroup" aria-label="Best time to focus" className="grid grid-cols-2 gap-2">
        {PEAKS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={prefs.peakTime === value}
            onClick={() => setPrefs({ peakTime: value })}
            className={clsx(
              'flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm',
              prefs.peakTime === value ? 'bg-accent font-medium text-accent-text' : 'bg-sunken hover:text-accent',
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
      <p className="mt-6 flex items-start gap-2 text-sm text-muted">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
        <span>
          Want your tasks on your phone and computer?{' '}
          <Link to="/account" onClick={onDone} className="text-accent underline">
            Sign in
          </Link>{' '}
          any time. It's optional.
        </span>
      </p>
    </>
  )
}

function Point({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-sm text-muted">{children}</span>
      </span>
    </li>
  )
}
