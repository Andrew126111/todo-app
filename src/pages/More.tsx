import { ChevronRight } from 'lucide-react'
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
    </Page>
  )
}
