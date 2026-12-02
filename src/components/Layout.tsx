import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { inboxTasks, todayTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { DataProvider } from '../hooks/DataProvider'
import { openDialog } from '../lib/dialogs'
import { usePrefs } from '../lib/prefs'
import { useTheme, useThemeClock } from '../lib/theme'
import { useToday } from '../lib/useToday'
import { DailyLoop } from './DailyLoop'
import { ErrorBoundary } from './ErrorBoundary'
import { FocusOverlay } from './FocusOverlay'
import { type NavItem, dockLeft, dockRight, isActive, railNav, settingsNav, accountNav } from './nav'
import { Capture } from './QuickAdd'
import { AuroraBackdrop } from './Sky'
import { TaskEditor } from './TaskEditor'
import { Toaster } from './Toaster'
import { Tour } from './Tour'

export function Layout() {
  const [{ largeText }] = usePrefs()
  // Everything is sized in rem, so a bigger root size scales text, buttons and spacing together.
  useEffect(() => {
    document.documentElement.style.fontSize = largeText ? '112.5%' : ''
  }, [largeText])
  // Keeps the sky colors in step with the clock.
  useThemeClock()
  // A new page gets a fresh error screen.
  const { pathname } = useLocation()

  return (
    <DataProvider>
      <AuroraBackdrop />
      <div className="relative flex h-full">
        <Rail />
        <main className="relative min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
        <Dock />
      </div>
      <TaskEditor />
      <Capture />
      <DailyLoop />
      <FocusOverlay />
      <Toaster />
      <Tour />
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

/** Desktop: a slim dark rail of icons. Names appear on hover. */
function Rail() {
  const counts = useNavCounts()
  const { pathname } = useLocation()

  return (
    <nav
      aria-label="Main"
      className="relative z-20 hidden w-[72px] shrink-0 flex-col items-center gap-1.5 bg-rail py-5 md:flex"
    >
      <LogoMark />
      <button
        type="button"
        onClick={() => openDialog('quick')}
        aria-label="Add task (N)"
        className="group relative mt-4 mb-3 flex size-11 items-center justify-center rounded-2xl bg-accent text-accent-text transition-transform hover:scale-105 active:scale-95"
      >
        <Plus className="size-5" strokeWidth={2.5} />
        <Tooltip>
          Add task <kbd className="ml-1 rounded border border-white/20 px-1 font-sans text-[10px]">N</kbd>
        </Tooltip>
      </button>
      {railNav.map((item) => (
        <RailLink key={item.to} item={item} active={isActive(item, pathname)} count={counts[item.to]} />
      ))}
      <div className="mt-auto">
        <RailLink item={accountNav} active={isActive(accountNav, pathname)} />
        <RailLink item={settingsNav} active={isActive(settingsNav, pathname)} />
      </div>
    </nav>
  )
}

function RailLink({ item, active, count }: { item: NavItem; active: boolean; count?: number }) {
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      aria-label={count ? `${item.label}, ${count}` : item.label}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'group relative flex size-11 items-center justify-center rounded-2xl transition-colors',
        active ? 'bg-white/10 text-white' : 'text-rail-text hover:bg-white/5 hover:text-white',
      )}
    >
      <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
      {active && <span className="absolute -left-[14px] h-5 w-1 rounded-r-full bg-accent" />}
      {!!count && (
        <span className="absolute top-1 right-1 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-semibold text-accent-text tabular-nums">
          {count > 99 ? '99+' : count}
        </span>
      )}
      <Tooltip>{item.label}</Tooltip>
    </Link>
  )
}

function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <span className="pointer-events-none absolute left-full z-30 ml-3 flex items-center rounded-lg bg-rail px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-white/10 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
      {children}
    </span>
  )
}

/** Small sun-over-horizon mark that takes the current accent color. */
function LogoMark() {
  const { phase } = useTheme()
  return (
    <Link to="/today" aria-label="Home" className="flex size-11 items-center justify-center">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <circle cx="16" cy={phase === 'night' ? 13 : 15} r="7" fill="var(--app-accent)" />
        <rect x="5" y="20" width="22" height="2.5" rx="1.25" fill="var(--app-rail-text)" />
        <rect x="9" y="25" width="14" height="2.5" rx="1.25" fill="var(--app-rail-text)" opacity="0.6" />
      </svg>
    </Link>
  )
}

/** Phone: a floating dock with the add button in the middle. */
function Dock() {
  const counts = useNavCounts()
  const { pathname } = useLocation()
  // On More's sub-pages, only "More" lights up.
  const dockActive = (item: NavItem) =>
    item.to === '/more' || item.to === '/lists' ? isActive(item, pathname) : pathname.startsWith(item.to)

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex h-16 max-w-md items-center justify-around rounded-[22px] bg-rail px-2 shadow-xl shadow-black/20 md:hidden"
    >
      {dockLeft.map((item) => (
        <DockLink key={item.to} item={item} active={dockActive(item)} count={counts[item.to]} />
      ))}
      <button
        type="button"
        aria-label="Add task"
        onClick={() => openDialog('quick')}
        className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-text active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} />
      </button>
      {dockRight.map((item) => (
        // The Inbox lives under More on phones, so More carries its count.
        <DockLink key={item.to} item={item} active={dockActive(item)} count={item.to === '/more' ? counts['/inbox'] : undefined} />
      ))}
    </nav>
  )
}

function DockLink({ item, active, count }: { item: NavItem; active: boolean; count?: number }) {
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      aria-label={count ? `${item.label}, ${count}` : item.label}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'relative flex w-14 flex-col items-center gap-0.5 py-1 text-[10px]',
        active ? 'text-white' : 'text-rail-text',
      )}
    >
      <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} />
      {item.label}
      {active && <span className="absolute -bottom-1.5 size-1 rounded-full bg-accent" />}
      {!!count && (
        <span className="absolute -top-0.5 right-2.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-semibold text-accent-text tabular-nums">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
