import {
  CalendarDays,
  ChartNoAxesColumn,
  Inbox,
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
}

export const primaryNav: NavItem[] = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarDays },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
]

export const settingsNav: NavItem = { to: '/settings', label: 'Settings', icon: Settings }

/** Phone bottom tabs: the four most-used views plus "More" for everything else. */
export const mobileTabs: NavItem[] = [
  ...primaryNav.slice(0, 4),
  { to: '/more', label: 'More', icon: Menu },
]
