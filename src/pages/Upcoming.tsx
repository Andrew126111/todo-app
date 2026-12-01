import { PageHeader } from '../components/PageHeader'
import { addDays, formatShortDate, fromISODate } from '../lib/dates'
import { useToday } from '../lib/useToday'

export function Upcoming() {
  const start = fromISODate(useToday())
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <>
      <PageHeader title="Upcoming" subtitle="The next 7 days." />
      <ol className="flex flex-col gap-6">
        {days.map((day, i) => (
          <li key={day.getTime()}>
            <h2 className="mb-2 flex items-baseline gap-2 border-b border-line pb-2 text-sm font-semibold">
              {i === 0
                ? 'Today'
                : i === 1
                  ? 'Tomorrow'
                  : day.toLocaleDateString(undefined, { weekday: 'long' })}
              <span className="font-normal text-faint">{formatShortDate(day)}</span>
            </h2>
            <p className="text-sm text-faint">Nothing scheduled</p>
          </li>
        ))}
      </ol>
    </>
  )
}
