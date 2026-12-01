import { ChevronRight, List } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { type NavItem, primaryNav, settingsNav } from '../components/nav'

const items: NavItem[] = [
  { to: '/lists', label: 'Lists', icon: List },
  ...primaryNav.slice(4),
  settingsNav,
]

/** Phone-only page holding the views that don't fit in the bottom tab bar. */
export function More() {
  return (
    <>
      <PageHeader title="More" />
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-3 px-4 py-3.5 active:bg-sunken">
              <Icon className="size-5 text-muted" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
