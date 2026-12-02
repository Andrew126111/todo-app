import clsx from 'clsx'
import { useState } from 'react'

export interface Bar {
  label: string
  value: number
  /** Tooltip text, e.g. "Wednesday: 4 done". Defaults to "label: value". */
  detail?: string
}

/**
 * A small single-series bar chart. One accent color (identity comes from the title),
 * thin bars with rounded tops on a quiet baseline, a tooltip on hover or focus,
 * and a hidden table for screen readers.
 */
export function BarChart({
  bars,
  label,
  height = 120,
  highlight,
  unit = '',
}: {
  bars: Bar[]
  /** What the chart shows, for screen readers and the table caption. */
  label: string
  height?: number
  /** Index of a bar to emphasize (e.g. today). */
  highlight?: number
  unit?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...bars.map((b) => b.value))

  return (
    <figure className="m-0">
      <div className="relative" aria-hidden>
        <div className="flex items-end gap-[2px] border-b border-line" style={{ height }}>
          {bars.map((bar, i) => {
            const pct = (bar.value / max) * 100
            return (
              <div
                key={i}
                tabIndex={-1}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                className="group relative flex h-full flex-1 items-end justify-center"
              >
                <div
                  className={clsx(
                    'w-full max-w-7 rounded-t-[4px] transition-[height,opacity] duration-500',
                    bar.value === 0 ? 'bg-line' : 'bg-accent',
                    highlight !== undefined && i !== highlight && bar.value > 0 && 'opacity-55',
                    hover === i && 'opacity-100!',
                  )}
                  style={{ height: bar.value === 0 ? 2 : `${Math.max(pct, 3)}%` }}
                />
                {hover === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1.5 rounded-lg bg-rail px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg">
                    {bar.detail ?? `${bar.label}: ${bar.value}${unit}`}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="mt-1.5 flex gap-[2px]">
          {bars.map((bar, i) => (
            <span
              key={i}
              className={clsx(
                'flex-1 truncate text-center text-[10px] text-muted',
                highlight === i && 'font-semibold text-text',
              )}
            >
              {bar.label}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {bars.map((bar, i) => (
            <tr key={i}>
              <th scope="row">{bar.label}</th>
              <td>
                {bar.value}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
