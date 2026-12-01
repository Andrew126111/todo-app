import clsx from 'clsx'
import { CheckCircle2, Plus } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useTheme } from '../lib/theme'
import { type NavItem, mobileTabs, primaryNav, settingsNav } from './nav'

export function Layout() {
  // Keeps the theme in sync with the OS while the preference is "system".
  useTheme()

  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
          <div className="mx-auto w-full max-w-2xl px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-10 md:px-8 md:pt-12">
            <Outlet />
          </div>
        </div>
      </main>
      <BottomTabs />
    </div>
  )
}

function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-sunken/50 px-3 py-5 md:flex">
      <div className="mb-6 flex items-center gap-2 px-3 text-[15px] font-semibold tracking-tight">
        <CheckCircle2 className="size-5 text-accent" strokeWidth={2.25} />
        Todo
      </div>

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {primaryNav.map((item) => (
          <SidebarLink key={item.to} item={item} />
        ))}
      </nav>

      <div className="mt-7 mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-faint uppercase">
        Lists
      </div>
      <button
        type="button"
        disabled
        title="Lists arrive in the next stage"
        className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm text-faint"
      >
        <Plus className="size-4" />
        New list
      </button>

      <div className="mt-auto">
        <SidebarLink item={settingsNav} />
      </div>
    </aside>
  )
}

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        clsx(
          'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm',
          isActive
            ? 'bg-accent-soft font-medium text-text'
            : 'text-muted hover:bg-sunken hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={clsx('size-4', isActive && 'text-accent')} />
          {item.label}
        </>
      )}
    </NavLink>
  )
}

function BottomTabs() {
  const { pathname } = useLocation()
  // Pages reached from "More" keep the More tab highlighted.
  const moreActive = ['/more', '/insights', '/settings', '/lists'].some((p) => pathname.startsWith(p))

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {mobileTabs.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                className={({ isActive }) => {
                  const active = item.to === '/more' ? moreActive : isActive
                  return clsx(
                    'flex h-15 flex-col items-center justify-center gap-1 text-[11px]',
                    active ? 'font-medium text-accent' : 'text-muted',
                  )
                }}
              >
                <Icon className="size-5" />
                {item.label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
