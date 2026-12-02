import { ChevronRight, Sparkles } from 'lucide-react'
import { startTour } from '../lib/tour'
import { Link } from 'react-router'
import { Page } from '../components/Page'
import { moreNav } from '../components/nav'
import { inboxTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'

/** Phone-only page holding the views that don't fit in the dock. */
export function More() {
  const { tasks } = useData()
  const counts: Record<string, number> = { '/inbox': inboxTasks(tasks).length }
  return (
    <Page title="More">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface dark:bg-surface/70">
        {moreNav.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-3 px-4 py-3.5 active:bg-sunken">
              <Icon className="size-5 text-accent" />
              <span className="flex-1">{label}</span>
              {!!counts[to] && <span className="text-sm text-faint tabular-nums">{counts[to]}</span>}
              <ChevronRight className="size-4 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={startTour}
        className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3.5 text-left text-accent"
      >
        <Sparkles className="size-5" />
        <span className="flex-1 font-medium">Show me around</span>
        <ChevronRight className="size-4" />
      </button>
    </Page>
  )
}
