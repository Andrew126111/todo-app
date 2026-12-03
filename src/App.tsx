import { type ComponentType, Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { Inbox } from './pages/Inbox'
import { Today } from './pages/Today'
import { Upcoming } from './pages/Upcoming'

/** Pages used less often load on first visit (they're still cached for offline use). */
function page<T extends Record<string, unknown>>(load: () => Promise<T>, name: keyof T) {
  const Lazy = lazy(async () => ({ default: (await load())[name] as ComponentType }))
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <Lazy />
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/today" replace />} />
          <Route path="today" element={<Today />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="upcoming" element={<Upcoming />} />
          <Route path="all" element={page(() => import('./pages/AllTasks'), 'AllTasks')} />
          <Route path="lists" element={page(() => import('./pages/Lists'), 'Lists')} />
          <Route path="lists/:listId" element={page(() => import('./pages/ListPage'), 'ListPage')} />
          <Route path="tags/:tag" element={page(() => import('./pages/TagPage'), 'TagPage')} />
          <Route path="search" element={page(() => import('./pages/Search'), 'Search')} />
          <Route path="focus" element={page(() => import('./pages/Focus'), 'Focus')} />
          <Route path="insights" element={page(() => import('./pages/Insights'), 'Insights')} />
          <Route path="account" element={page(() => import('./pages/Account'), 'Account')} />
          <Route path="settings" element={page(() => import('./pages/Settings'), 'Settings')} />
          <Route path="more" element={page(() => import('./pages/More'), 'More')} />
          <Route path="*" element={page(() => import('./pages/NotFound'), 'NotFound')} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
