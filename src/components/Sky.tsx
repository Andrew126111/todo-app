import clsx from 'clsx'
import type { ReactNode } from 'react'
import { useHour } from '../lib/useHour'
import { type Phase, useTheme } from '../lib/theme'

// The sun and moon travel across the right part of the sky, clear of the title.
const ARC_START = 0.48
const ARC_WIDTH = 0.42

/** Progress of the sun (5:00 → 20:00) or moon (20:00 → 5:00) across the sky, 0 to 1. */
function orbProgress(hour: number, phase: Phase): number {
  if (phase === 'night') return (hour >= 20 ? hour - 20 : hour + 4) / 9
  return Math.min(Math.max((hour - 5) / 15, 0), 1)
}

/** The time-of-day sky behind each page's title. */
export function SkyHeader({
  title,
  subtitle,
  eyebrow,
  action,
  size = 'compact',
}: {
  title: ReactNode
  subtitle?: ReactNode
  /** Small line above the title, e.g. "Good morning". */
  eyebrow?: ReactNode
  /** Buttons or a progress ring, shown on the right. */
  action?: ReactNode
  size?: 'hero' | 'compact'
}) {
  const { phase } = useTheme()
  const hour = useHour()
  const progress = orbProgress(hour, phase)
  const x = ARC_START + progress * ARC_WIDTH
  // Highest in the middle of the arc (noon, midnight).
  const lift = Math.sin(progress * Math.PI)
  const night = phase === 'night'
  const hero = size === 'hero'
  const orb = hero ? 84 : 60

  return (
    <header
      className={clsx(
        'sky relative overflow-hidden text-sky-ink',
        hero ? 'h-[230px] md:h-[250px]' : 'h-[150px] md:h-[164px]',
      )}
      style={{
        background: night
          ? // At night the sky fades into the Aurora background instead of ending in a hard edge.
            'linear-gradient(180deg, var(--sky-top) 0%, var(--sky-bottom) 55%, transparent 100%)'
          : 'linear-gradient(180deg, var(--sky-top), var(--sky-bottom))',
      }}
    >
      {/* Sun, or a crescent moon at night (drawn with an inset shadow, so the sky shows through). */}
      <div
        aria-hidden
        className="absolute rounded-full transition-[left,top] duration-1000"
        style={{
          width: orb,
          height: orb,
          left: `calc(${x * 100}% - ${orb / 2}px)`,
          top: `${(hero ? 74 : 54) - lift * (hero ? 48 : 32)}px`,
          ...(night
            ? {
                boxShadow: `inset ${orb * 0.22}px ${-orb * 0.1}px 0 0 var(--sky-orb)`,
                filter: 'drop-shadow(0 0 18px rgb(233 230 212 / 0.25))',
                transform: 'rotate(-20deg)',
              }
            : { background: 'var(--sky-orb)', boxShadow: '0 0 60px 18px rgb(255 245 220 / 0.45)' }),
        }}
      />

      {night ? <Stars /> : <Clouds hero={hero} />}

      <div
        className={clsx(
          'relative mx-auto flex h-full max-w-5xl items-start justify-between gap-4 px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] md:px-10 md:pt-8',
          // On phones the big header puts its buttons under the title, so their labels always fit.
          hero && 'max-md:flex-col max-md:justify-start max-md:gap-3',
        )}
      >
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-sm opacity-75">{eyebrow}</p>}
          <h1
            className={clsx(
              'font-display leading-[0.95] tracking-tight break-words',
              hero ? 'text-[40px] md:text-[56px]' : 'text-[40px] md:text-[46px]',
            )}
          >
            {title}
          </h1>
          {subtitle && (
            <p className={clsx('mt-1 font-display italic opacity-80 max-md:pr-16', hero ? 'text-[22px]' : 'text-lg')}>
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="flex shrink-0 items-center gap-3 pt-1">{action}</div>}
      </div>
    </header>
  )
}

function Clouds({ hero }: { hero: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 opacity-80">
      <div
        className="absolute rounded-full"
        style={{ width: 180, height: 30, right: '-30px', top: hero ? 128 : 96, background: 'var(--sky-cloud)' }}
      />
      <div
        className="absolute rounded-full"
        style={{ width: 120, height: 22, right: '70px', top: hero ? 116 : 84, background: 'var(--sky-cloud)' }}
      />
      <div
        className="absolute hidden rounded-full md:block"
        style={{ width: 140, height: 24, left: '38%', top: hero ? 156 : 112, background: 'var(--sky-cloud)', opacity: 0.7 }}
      />
    </div>
  )
}

const STARS = [
  [8, 30], [16, 62], [24, 22], [33, 48], [41, 18], [52, 70], [58, 34], [66, 56],
  [73, 20], [79, 64], [86, 38], [93, 26], [12, 80], [47, 86], [70, 84], [96, 72],
]

function Stars() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {STARS.map(([x, y], i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: i % 3 === 0 ? 3 : 2,
            height: i % 3 === 0 ? 3 : 2,
            opacity: 0.8,
            animation: `twinkle ${3 + (i % 4)}s ease-in-out ${i * 0.4}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

/** Night only: soft drifting color glows behind the whole app (the Aurora look). */
export function AuroraBackdrop() {
  const { phase } = useTheme()
  if (phase !== 'night') return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <div
        className="absolute rounded-full blur-3xl"
        style={{ width: 520, height: 520, left: '20%', top: '18%', background: '#3b2a7a', opacity: 0.45, animation: 'aurora-drift 18s ease-in-out infinite' }}
      />
      <div
        className="absolute rounded-full blur-3xl"
        style={{ width: 440, height: 440, right: '-6%', top: '40%', background: '#0f5a63', opacity: 0.4, animation: 'aurora-drift 22s ease-in-out -6s infinite' }}
      />
      <div
        className="absolute rounded-full blur-3xl"
        style={{ width: 360, height: 360, left: '45%', bottom: '-12%', background: '#7a2a5e', opacity: 0.32, animation: 'aurora-drift 26s ease-in-out -12s infinite' }}
      />
    </div>
  )
}
