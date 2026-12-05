import { focusLabel } from '../../lib/insights'

const SIZE = 290
const C = SIZE / 2
const INNER = 58
const MAX_LEN = 52

const hourLabel = (h: number) =>
  new Date(2026, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' }).replace(':00', '')

/** A 24-hour clock with a bar for each hour: longer means more focus started then. */
export function FocusClock({ hours }: { hours: number[] }) {
  const total = hours.reduce((a, b) => a + b, 0)
  const max = Math.max(...hours, 1)
  const peak = hours.indexOf(Math.max(...hours))

  return (
    <section className="flex flex-col items-center self-start rounded-[28px] border border-line bg-surface p-5 md:p-6 dark:bg-surface/70">
      <h2 className="self-start font-display text-2xl leading-tight">Your focus clock</h2>
      <p className="mb-2 self-start text-sm text-muted">
        {total ? `${focusLabel(total)} of focus, by the hour it started` : 'When you focus, by the hour'}
      </p>

      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-full max-w-[300px]"
        role="img"
        aria-label={total ? `You focus most around ${hourLabel(peak)}` : 'No focus sessions yet'}
      >
        <circle cx={C} cy={C} r={INNER - 6} fill="var(--app-sunken)" />
        {hours.map((m, h) => {
          const angle = (h / 24) * Math.PI * 2 - Math.PI / 2
          const len = total ? 4 + (m / max) * MAX_LEN : 4
          const x1 = C + Math.cos(angle) * INNER
          const y1 = C + Math.sin(angle) * INNER
          const x2 = C + Math.cos(angle) * (INNER + len)
          const y2 = C + Math.sin(angle) * (INNER + len)
          const isPeak = total > 0 && h === peak
          return (
            <line
              key={h}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              strokeWidth={7}
              strokeLinecap="round"
              stroke="var(--app-accent)"
              opacity={!total || m === 0 ? 0.15 : isPeak ? 1 : 0.5}
            >
              <title>{`${hourLabel(h)}: ${m} min`}</title>
            </line>
          )
        })}
        {[0, 6, 12, 18].map((h) => {
          const angle = (h / 24) * Math.PI * 2 - Math.PI / 2
          const r = INNER + MAX_LEN + 12
          return (
            <text
              key={h}
              x={C + Math.cos(angle) * r}
              y={C + Math.sin(angle) * r}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fill="var(--app-faint)"
            >
              {hourLabel(h)}
            </text>
          )
        })}
        <text x={C} y={C - 8} textAnchor="middle" fontSize="10" fill="var(--app-muted)">
          {total ? 'Best focus' : 'No sessions'}
        </text>
        <text
          x={C}
          y={C + 14}
          textAnchor="middle"
          fontSize="24"
          fill="var(--app-text)"
          style={{ fontFamily: 'var(--app-font-display)' }}
        >
          {total ? hourLabel(peak) : 'yet'}
        </text>
      </svg>
      {!total && <p className="mt-1 text-center text-xs text-muted">Finish a few Focus sessions and your best hours light up.</p>}
    </section>
  )
}
