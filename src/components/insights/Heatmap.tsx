import clsx from 'clsx'
import { fromISODate } from '../../lib/dates'
import { heatmapWeeks } from '../../lib/wrapped'

const WEEKS = 20
/** Shade steps: share of the accent color for 1, 2–3, 4–5 and 6+ tasks. */
const LEVELS = [0, 30, 55, 80, 100]
const level = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4)
const shade = (l: number) =>
  l === 0 ? undefined : `color-mix(in srgb, var(--app-accent) ${LEVELS[l]}%, transparent)`

/** The last 20 weeks, a square per day, darker the more you finished. */
export function Heatmap({ byDay, today, best }: { byDay: Map<string, number>; today: string; best: number }) {
  const weeks = heatmapWeeks(today, WEEKS)
  const total = weeks.flat().reduce((sum, d) => sum + (d <= today ? (byDay.get(d) ?? 0) : 0), 0)
  const activeDays = weeks.flat().filter((d) => d <= today && (byDay.get(d) ?? 0) > 0).length

  return (
    <section className="mb-6 rounded-[28px] border border-line bg-surface p-5 md:p-6 dark:bg-surface/70">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="font-display text-2xl leading-tight">Your last 20 weeks</h2>
          <p className="text-sm text-muted">
            {total} {total === 1 ? 'task' : 'tasks'} finished on {activeDays} {activeDays === 1 ? 'day' : 'days'}
            {best > 1 ? ` · best streak ${best} days` : ''}
          </p>
        </div>
      </div>

      <div
        role="grid"
        aria-label="Tasks finished per day, last 20 weeks"
        className="grid gap-[3px] md:gap-1"
        style={{ gridTemplateColumns: `auto repeat(${WEEKS}, minmax(0, 1fr))` }}
      >
        {/* Month names above the weeks they start in. */}
        <span aria-hidden />
        {weeks.map((week, w) => {
          const first = fromISODate(week[0])
          const newMonth = w === 0 || first.getDate() <= 7
          return (
            <span key={week[0]} aria-hidden className="h-4 overflow-visible text-[10px] leading-none whitespace-nowrap text-faint">
              {newMonth ? first.toLocaleDateString(undefined, { month: 'short' }) : ''}
            </span>
          )
        })}
        {Array.from({ length: 7 }, (_, d) => (
          <div key={d} role="row" className="contents">
            <span aria-hidden className="flex items-center pr-1.5 text-[10px] leading-none text-faint">
              {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'][d]}
            </span>
            {weeks.map((week) => {
              const date = week[d]
              const n = byDay.get(date) ?? 0
              const future = date > today
              const l = level(n)
              const label = `${fromISODate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${n} finished`
              return (
                <span
                  key={date}
                  role="gridcell"
                  aria-label={label}
                  title={future ? undefined : label}
                  className={clsx(
                    'aspect-square w-full max-w-7 rounded-[3px] md:rounded-[5px]',
                    future ? 'bg-transparent' : l === 0 && 'bg-sunken',
                    date === today && 'ring-2 ring-text/60 ring-offset-1 ring-offset-surface',
                  )}
                  style={future ? undefined : { background: shade(l) }}
                />
              )
            })}
          </div>
        ))}
      </div>

      <div aria-hidden className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-faint">
        Less
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={clsx('size-[11px] rounded-[3px]', l === 0 && 'bg-sunken')} style={{ background: shade(l) }} />
        ))}
        More
      </div>
    </section>
  )
}
