import { ArrowDown, ArrowUp, Flame, Minus, Timer, Trophy } from 'lucide-react'
import { fromISODate } from '../../lib/dates'
import { useCountUp } from '../../lib/useCountUp'
import type { WeekSummary } from '../../lib/wrapped'
import { PipArt } from '../PipArt'

/** The big card at the top of Insights: what you got done this week, at a glance. */
export function WeekHero({ week, streak }: { week: WeekSummary; streak: { current: number; best: number } }) {
  const count = useCountUp(week.done)
  const diff = week.done - week.lastWeekDone
  return (
    <section
      aria-label="This week"
      className="relative mb-6 overflow-hidden rounded-[28px] bg-[#16182f] p-6 text-white shadow-xl md:p-8"
    >
      <div aria-hidden className="scene-blob absolute -top-20 -left-16 size-72 rounded-full bg-[#5b3fd6] opacity-50 blur-3xl" />
      <div
        aria-hidden
        className="scene-blob absolute -right-16 -bottom-24 size-80 rounded-full bg-[#e0605f] opacity-40 blur-3xl"
        style={{ animationDelay: '-8s' }}
      />
      <PipArt pose={week.done > 0 ? 'happy' : 'wave'} size={64} breathe className="absolute top-5 right-5 md:top-7 md:right-7" />

      <div className="relative">
        <p className="text-sm text-white/70">This week</p>
        <p className="mt-1 flex items-end gap-3">
          <span className="font-display text-[84px] leading-[0.85] tabular-nums md:text-[110px]">{count}</span>
          <span className="pb-2 text-lg text-white/80">{week.done === 1 ? 'task done' : 'tasks done'}</span>
        </p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm backdrop-blur-sm">
          {diff > 0 ? (
            <ArrowUp className="size-4 text-emerald-300" />
          ) : diff < 0 ? (
            <ArrowDown className="size-4 text-rose-300" />
          ) : (
            <Minus className="size-4 text-white/60" />
          )}
          {diff > 0
            ? `${diff} more than last week`
            : diff < 0
              ? `${-diff} fewer than last week`
              : week.done
                ? 'Same as last week'
                : 'A fresh week. Finish one thing to start.'}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-2 md:max-w-lg">
          <Stat icon={<Flame className="size-4 text-orange-300" />} value={`${streak.current}`} label="day streak" />
          <Stat icon={<Timer className="size-4 text-sky-300" />} value={shortMinutes(week.focusMinutes)} label="focused" />
          <Stat
            icon={<Trophy className="size-4 text-amber-300" />}
            value={week.bestDay ? fromISODate(week.bestDay).toLocaleDateString(undefined, { weekday: 'short' }) : '—'}
            label="best day"
          />
        </div>
      </div>
    </section>
  )
}

/** 125 → "2h 5m", 40 → "40m": short enough for the small stat boxes. */
function shortMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="font-display text-xl leading-none tabular-nums md:text-2xl">{value}</span>
      </div>
      <p className="mt-1 text-xs text-white/65">{label}</p>
    </div>
  )
}
