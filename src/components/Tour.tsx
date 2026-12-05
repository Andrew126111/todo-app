import clsx from 'clsx'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Layers,
  Lightbulb,
  MousePointerClick,
  PenLine,
  Search,
  Sun,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { endTour, goToStep, useTourStep } from '../lib/tour'
import { PipArt } from './PipArt'

interface Step {
  /** The page this step shows. */
  route: string
  /** `data-tour` name of the thing to point at; without one the card stands alone. */
  target?: string
  icon: ReactNode
  title: string
  body: ReactNode
}

const STEPS: Step[] = [
  {
    route: '/today',
    icon: <PipArt pose="wave" size={40} feet={false} />,
    title: 'Hi, I’m Pip!',
    body: 'Let me show you around Doable. It takes about a minute, and you can leave any time.',
  },
  {
    route: '/today',
    target: 'add',
    icon: <PenLine className="size-5" />,
    title: 'Just type it',
    body: (
      <>
        Write it how you'd say it. <Example>Bio quiz fri 3pm !1 ~1h</Example> sets the day, the time, makes it a
        must-do, and says it takes an hour. The + button adds a task from any page.
      </>
    ),
  },
  {
    route: '/today',
    target: 'plan',
    icon: <Sun className="size-5" />,
    title: 'Plan my day',
    body: 'Each morning, pick what you’ll do today. Hard tasks go in the hours you focus best. In the evening it becomes Wrap up.',
  },
  {
    route: '/today',
    target: 'next',
    icon: <Lightbulb className="size-5" />,
    title: 'Not sure where to start?',
    body: 'Up next picks one task for right now, and tells you why it picked it.',
  },
  {
    route: '/today',
    icon: <MousePointerClick className="size-5" />,
    title: 'Tap a task for more',
    body: 'Add notes and steps, make it repeat, or add it to your calendar for a reminder. Big task? “Break it down” turns it into small steps.',
  },
  {
    route: '/upcoming',
    target: 'week',
    icon: <CalendarDays className="size-5" />,
    title: 'Your week, like a forecast',
    body: 'Sunny days are light, rainy days are packed. When a day is packed, Doable offers to move things to a lighter one.',
  },
  {
    route: '/lists',
    target: 'lists',
    icon: <Layers className="size-5" />,
    title: 'Lists and sections',
    body: 'Make a list for each part of your life, like School. Inside it, add a section for each class so nothing gets lost.',
  },
  {
    route: '/focus',
    target: 'focus',
    icon: <Timer className="size-5" />,
    title: 'Focus, then rest',
    body: 'Press Start for a 25 minute Pomodoro. Picking a task is optional. Breaks come between rounds, and a longer one every 4.',
  },
  {
    route: '/search',
    target: 'search',
    icon: <Search className="size-5" />,
    title: 'Find anything',
    body: 'Search tasks, notes, #tags and lists. On a computer, press / from any page.',
  },
  {
    route: '/insights',
    icon: <TrendingUp className="size-5" />,
    title: 'Learn what works for you',
    body: 'As you use Doable, Insights shows your patterns, like the time of day you focus best.',
  },
  {
    route: '/settings',
    target: 'settings',
    icon: <PipArt pose="happy" size={40} feet={false} />,
    title: 'That’s it!',
    body: 'Set your name, turn off anything you don’t need (even me), or make the text larger here. You can replay this tour from here too. Tap me on any page to say hi.',
  },
]

const PAD = 8

/** A step-by-step tour of the app: it visits each page and points at the part it's talking about. */
export function Tour() {
  const index = useTourStep()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const rect = useTargetRect(index === null ? undefined : STEPS[index], pathname)
  const nextRef = useRef<HTMLButtonElement>(null)

  const step = index === null ? null : STEPS[index]

  // Go to the step's page.
  useEffect(() => {
    if (step && pathname !== step.route) navigate(step.route)
  }, [step, pathname, navigate])

  useEffect(() => {
    if (index !== null) nextRef.current?.focus({ preventScroll: true })
  }, [index])

  useEffect(() => {
    if (index === null) return
    function onKey(e: KeyboardEvent) {
      if (index === null) return
      if (e.key === 'Escape') finish()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft' && index > 0) goToStep(index - 1)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  if (index === null || !step) return null
  const last = index === STEPS.length - 1

  function finish() {
    endTour()
    navigate('/today')
  }
  function next() {
    if (index === null) return
    if (last) finish()
    else goToStep(index + 1)
  }

  // The card goes on whichever side of the highlighted part has more room.
  const cardOnTop = rect !== null && rect.top > window.innerHeight - rect.bottom

  return (
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* Dims everything except what this step is about, and keeps taps from wandering off mid-tour. */}
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-white/80 transition-all duration-300 ease-out"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            // A huge pixel spread fails to draw on big screens; 200vmax always covers the page.
            boxShadow: '0 0 0 200vmax rgb(15 12 10 / 0.55)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgb(15_12_10/0.55)] transition-opacity" />
      )}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className={clsx(
          'absolute inset-x-4 mx-auto max-w-md rounded-3xl bg-surface p-5 shadow-2xl ring-1 ring-line',
          'animate-[sheet-up_250ms_ease-out]',
          cardOnTop
            ? 'top-[calc(1rem+env(safe-area-inset-top))]'
            : 'bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8',
        )}
        key={index}
      >
        <div className="mb-3 flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            {step.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">
              {index + 1} of {STEPS.length}
            </p>
            <h2 id="tour-title" className="font-display text-2xl leading-tight">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="End the tour"
            className="self-start rounded-full p-1.5 text-faint hover:bg-sunken hover:text-text"
          >
            <X className="size-5" />
          </button>
        </div>
        <p className="text-[15px] leading-relaxed text-muted">{step.body}</p>

        <div className="mt-4 flex items-center gap-2">
          <div className="flex flex-1 gap-1" aria-hidden>
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={clsx('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-accent' : 'w-1.5 bg-line')}
              />
            ))}
          </div>
          {index > 0 && (
            <button
              type="button"
              onClick={() => goToStep(index - 1)}
              className="flex items-center gap-1 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-sunken hover:text-text"
            >
              <ArrowLeft className="size-4" />
              Back
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={next}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-text"
          >
            {last ? 'Done' : index === 0 ? 'Start' : 'Next'}
            {last ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  )
}

function Example({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-sunken px-1.5 py-0.5 font-medium whitespace-nowrap text-text">{children}</span>
}

/**
 * Where the step's target is on screen, kept up to date while the page loads, scrolls or resizes.
 * Null when the step has no target, or it isn't on this page (e.g. no "Up next" without tasks).
 */
function useTargetRect(step: Step | undefined, pathname: string): DOMRect | null {
  const key = step?.target && pathname === step.route ? `${step.target}@${pathname}` : null
  const [found, setFound] = useState<{ key: string; rect: DOMRect | null } | null>(null)

  useEffect(() => {
    if (!key || !step?.target) return
    let scrolled = false
    const find = () =>
      [...document.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`)].find((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })
    const id = setInterval(() => {
      const el = find()
      if (el && !scrolled) {
        scrolled = true
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
      const r = el?.getBoundingClientRect() ?? null
      setFound((prev) =>
        prev?.key === key &&
        (prev.rect === r ||
          (prev.rect && r && prev.rect.top === r.top && prev.rect.left === r.left && prev.rect.width === r.width && prev.rect.height === r.height))
          ? prev
          : { key, rect: r },
      )
    }, 100)
    return () => clearInterval(id)
  }, [key, step])

  return found && found.key === key ? found.rect : null
}
