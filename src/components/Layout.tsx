import clsx from 'clsx'
import { CheckCircle2, Plus } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { countOpenByList, inboxTasks, todayTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { DataProvider } from '../hooks/DataProvider'
import { colorHex } from '../lib/colors'
import { openDialog } from '../lib/dialogs'
import { useTheme } from '../lib/theme'
import { useToday } from '../lib/useToday'
import { type NavItem, mobileTabs, primaryNav, settingsNav } from './nav'
import { NewListForm } from './NewListForm'
import { Capture } from './QuickAdd'
import { DailyLoop } from './DailyLoop'
import { TaskEditor } from './TaskEditor'
import { Toaster } from './Toaster'

export function Layout() {
  // Keeps the theme in sync with the OS while the preference is "system".
  useTheme()

  return (
    <DataProvider>
      <div className="flex h-full">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
            <div className="mx-auto w-full max-w-2xl px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-24 md:px-8 md:pt-12">
              <Outlet />
            </div>
          </div>
        </main>
        <AddButton />
        <BottomTabs />
      </div>
      <TaskEditor />
      <Capture />
      <DailyLoop />
      <Toaster />
    </DataProvider>
  )
}

/** Badge counts for the main views. */
function useNavCounts(): Record<string, number> {
  const { tasks } = useData()
  const today = useToday()
  const { overdue, today: dueToday } = todayTasks(tasks, today)
  return { '/today': overdue.length + dueToday.length, '/inbox': inboxTasks(tasks).length }
}

function Sidebar() {
  const { tasks, lists } = useData()
  const navCounts = useNavCounts()
  const listCounts = countOpenByList(tasks)

  return (
    <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-sunken/50 px-3 py-5 md:flex">
      <div className="mb-6 flex items-center gap-2 px-3 text-[15px] font-semibold tracking-tight">
        <CheckCircle2 className="size-5 text-accent" strokeWidth={2.25} />
        Todo
      </div>

      <button
        type="button"
        onClick={() => openDialog('quick')}
        className="mb-4 flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent-soft"
      >
        <Plus className="size-4" strokeWidth={2.5} />
        <span className="flex-1 text-left">Add task</span>
        <kbd className="rounded border border-line px-1.5 font-sans text-[11px] font-normal text-faint">N</kbd>
      </button>

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {primaryNav.map((item) => (
          <SidebarLink key={item.to} item={item} count={navCounts[item.to]} />
        ))}
      </nav>

      <div className="mt-7 mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-faint uppercase">
        Lists
      </div>
      <nav className="flex flex-col gap-0.5" aria-label="Lists">
        {lists.map((list) => (
          <SidebarLink
            key={list.id}
            item={{ to: `/lists/${list.id}`, label: list.name }}
            dot={colorHex(list.color)}
            count={listCounts.get(list.id)}
          />
        ))}
      </nav>
      <NewListForm className="mt-0.5 rounded-lg px-3 py-1.5 text-sm" />

      <div className="mt-auto pt-6">
        <SidebarLink item={settingsNav} />
      </div>
    </aside>
  )
}

function SidebarLink({
  item,
  count,
  dot,
}: {
  item: Pick<NavItem, 'to' | 'label'> & { icon?: NavItem['icon'] }
  count?: number
  dot?: string
}) {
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
          {Icon && <Icon className={clsx('size-4', isActive && 'text-accent')} />}
          {dot && (
            <span className="flex size-4 items-center justify-center">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: dot }} />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {!!count && <span className="text-xs text-faint tabular-nums">{count}</span>}
        </>
      )}
    </NavLink>
  )
}

/** Floating + button on phones, above the tab bar. */
function AddButton() {
  return (
    <button
      type="button"
      aria-label="Add task"
      onClick={() => openDialog('quick')}
      className="fixed right-5 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-accent text-accent-text shadow-lg shadow-accent/30 active:scale-95 md:hidden"
    >
      <Plus className="size-6" strokeWidth={2.5} />
    </button>
  )
}

function BottomTabs() {
  const { pathname } = useLocation()
  const navCounts = useNavCounts()
  // Pages reached from "More" keep the More tab highlighted.
  const moreActive = ['/more', '/insights', '/settings', '/lists', '/tags'].some((p) =>
    pathname.startsWith(p),
  )

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {mobileTabs.map((item) => {
          const Icon = item.icon
          const count = navCounts[item.to]
          return (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                className={({ isActive }) => {
                  const active = item.to === '/more' ? moreActive : isActive
                  return clsx(
                    'relative flex h-15 flex-col items-center justify-center gap-1 text-[11px]',
                    active ? 'font-medium text-accent' : 'text-muted',
                  )
                }}
              >
                <span className="relative">
                  <Icon className="size-5" />
                  {!!count && (
                    <span className="absolute -top-1.5 left-3.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-semibold text-accent-text tabular-nums">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </span>
                {item.label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
