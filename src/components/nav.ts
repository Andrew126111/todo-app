import {
  CalendarDays,
  ChartNoAxesColumn,
  Inbox,
  Layers,
  type LucideIcon,
  Menu,
  Settings,
  Sun,
  Timer,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Other paths that count as this item being active. */
  also?: string[]
}

export const railNav: NavItem[] = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarDays },
  { to: '/lists', label: 'Lists', icon: Layers, also: ['/tags'] },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
]

export const settingsNav: NavItem = { to: '/settings', label: 'Settings', icon: Settings }

/** Phone dock: two on each side of the add button. */
export const dockLeft: NavItem[] = [railNav[0], railNav[1]]
export const dockRight: NavItem[] = [
  railNav[2],
  { to: '/more', label: 'More', icon: Menu, also: ['/lists', '/tags', '/focus', '/insights', '/settings'] },
]

/** Items on the phone's More page. */
export const moreNav: NavItem[] = [railNav[3], railNav[4], railNav[5], settingsNav]

export function isActive(item: NavItem, pathname: string): boolean {
  return [item.to, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`))
}
