import { useEffect, useRef, useState } from 'react'
import { doneToday, todayTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { useHour } from '../lib/useHour'
import { useToday } from '../lib/useToday'

/**
 * Pip, a small bird that perches on the edge of every page.
 * It breathes and blinks, its eyes follow your pointer, it hops when you finish a task,
 * says something kind when tapped, and sleeps late at night.
 * Everything here is decoration: nothing depends on it, and it can be turned off in Settings.
 */

const KIND_WORDS = [
  'You got this!',
  'One thing at a time.',
  'Tiny steps still count.',
  'Drink some water?',
  'Stretch break?',
  'Proud of you.',
  'Chirp!',
  'Breathe. Then begin.',
]

export function Pip() {
  const { tasks } = useData()
  const today = useToday()
  const hour = useHour()
  const done = doneToday(tasks, today).length
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  const left = overdue.length + dueToday.length

  const [line, setLine] = useState<string | null>(null)
  const [awake, setAwake] = useState(false)
  const lineTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const birdRef = useRef<SVGGElement>(null)
  const heartRef = useRef<SVGGElement>(null)
  const pupilsRef = useRef<SVGGElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const lastDone = useRef(done)

  const sleeping = (hour >= 23 || hour < 6) && !awake

  // A happy hop and a heart when you finish a task.
  useEffect(() => {
    if (done > lastDone.current) {
      hop(birdRef.current, 2)
      heartRef.current?.animate(
        [
          { opacity: 0, transform: 'translateY(0) scale(0.6)' },
          { opacity: 1, transform: 'translateY(-10px) scale(1)', offset: 0.3 },
          { opacity: 0, transform: 'translateY(-22px) scale(1)' },
        ],
        { duration: 1200, easing: 'ease-out' },
      )
    }
    lastDone.current = done
  }, [done])

  // Eyes follow the pointer (on devices that have one).
  useEffect(() => {
    if (sleeping) return
    let frame = 0
    function onMove(e: PointerEvent) {
      if (e.pointerType === 'touch') return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = svgRef.current?.getBoundingClientRect()
        if (!box || !pupilsRef.current) return
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height / 2)
        const dist = Math.hypot(dx, dy) || 1
        const reach = Math.min(1.6, dist / 60)
        pupilsRef.current.style.transform = `translate(${(dx / dist) * reach}px, ${(dy / dist) * reach}px)`
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [sleeping])

  useEffect(() => () => clearTimeout(lineTimer.current), [])

  function say(text: string) {
    setLine(text)
    clearTimeout(lineTimer.current)
    lineTimer.current = setTimeout(() => {
      setLine(null)
      setAwake(false)
    }, 3200)
  }

  function onTap() {
    if (sleeping) {
      setAwake(true)
      say('Zzz… oh! Hi.')
      return
    }
    hop(birdRef.current, 1)
    const context = [
      done > 0 && `${done} done today. Nice!`,
      left === 0 && done > 0 && 'All clear for today!',
      hour < 11 && 'Morning! What’s first?',
      hour >= 21 && 'Rest is part of the plan.',
    ].filter((x): x is string => !!x)
    const pool = [...KIND_WORDS, ...context, ...context]
    let next = pool[Math.floor(Math.random() * pool.length)]
    if (next === line) next = pool[(pool.indexOf(next) + 1) % pool.length]
    say(next)
  }

  return (
    <div className="pip pointer-events-none absolute -top-[57px] right-12 z-10 md:right-16">
      {line && (
        <p
          role="status"
          className="pip-bubble absolute right-1 bottom-full mb-1.5 rounded-2xl rounded-br-sm bg-surface px-3 py-1.5 text-sm whitespace-nowrap text-text shadow-lg ring-1 ring-line"
        >
          {line}
        </p>
      )}
      <button
        type="button"
        onClick={onTap}
        aria-label={sleeping ? 'Pip the bird is asleep. Tap to wake' : 'Pip the bird. Tap for a kind word'}
        className="pointer-events-auto block rounded-full outline-offset-2"
      >
        <svg ref={svgRef} width="60" height="58" viewBox="0 0 52 50" aria-hidden className="overflow-visible drop-shadow-[0_2px_3px_rgb(0_0_0/0.12)]">
          {/* Heart for finished tasks */}
          <g ref={heartRef} style={{ opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' }}>
            <path d="M34 6c-1.6-2.4-5-1.4-5 1.2 0 2.3 3.2 4.3 5 5.6 1.8-1.3 5-3.3 5-5.6 0-2.6-3.4-3.6-5-1.2z" fill="#e8607a" />
          </g>

          <g ref={birdRef} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
            <g className={sleeping ? 'pip-sleep' : 'pip-breathe'} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
              {/* Tail */}
              <path d="M8 31c-5-1-7-5-6-8 3 2 6 3 9 3z" fill="#e39a32" />
              {/* Body */}
              <ellipse cx="26" cy="30" rx="17" ry="15" fill="#f6b94f" stroke="#e39a32" strokeWidth="0.8" />
              {/* Belly */}
              <ellipse cx="29" cy="35" rx="10" ry="8.5" fill="#fde7b8" />
              {/* Wing */}
              <path d="M13 29c2-6 9-7 12-3-1 6-7 9-12 3z" fill="#e8a23c" />
              {/* Tuft */}
              <path d="M27 15c-1-4 1-6 3-6-1 2 0 4 1 5z" fill="#e39a32" />
              {/* Cheek */}
              <ellipse cx="36" cy="30" rx="3" ry="2" fill="#f4a3a0" opacity="0.75" />
              {/* Beak */}
              <path d="M40 24.5l6 2.3-6 2.4z" fill="#e8743b" />

              {sleeping ? (
                <path d="M31 25c1.3 1.4 3.7 1.4 5 0" stroke="#2b2622" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              ) : (
                <g className="pip-blink" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                  <circle cx="34" cy="24" r="3.2" fill="#2b2622" />
                  <g ref={pupilsRef} style={{ transition: 'transform 120ms ease-out' }}>
                    <circle cx="35" cy="23" r="1.1" fill="#fff" />
                  </g>
                </g>
              )}
            </g>
            {/* Feet, resting on the page edge */}
            <path d="M22 44v4M30 44v4" stroke="#e8743b" strokeWidth="1.8" strokeLinecap="round" />
          </g>

          {sleeping && (
            <g fill="currentColor" className="text-sky-ink" fontFamily="Georgia, serif" fontStyle="italic">
              <text x="40" y="12" fontSize="9" className="pip-z">z</text>
              <text x="45" y="5" fontSize="7" className="pip-z" style={{ animationDelay: '0.8s' }}>z</text>
            </g>
          )}
        </svg>
      </button>
    </div>
  )
}

function hop(el: Element | null, times: number) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const frames: Keyframe[] = [{ transform: 'translateY(0) scale(1, 1)' }]
  for (let i = 0; i < times; i++) {
    frames.push({ transform: 'translateY(1px) scale(1.06, 0.92)' }, { transform: 'translateY(-10px) scale(0.96, 1.05)' })
  }
  frames.push({ transform: 'translateY(0) scale(1, 1)' })
  el.animate(frames, { duration: 380 * times, easing: 'ease-in-out' })
}
