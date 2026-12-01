import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { Focus } from './pages/Focus'
import { Inbox } from './pages/Inbox'
import { Insights } from './pages/Insights'
import { ListPage } from './pages/ListPage'
import { Lists } from './pages/Lists'
import { More } from './pages/More'
import { NotFound } from './pages/NotFound'
import { Settings } from './pages/Settings'
import { TagPage } from './pages/TagPage'
import { Today } from './pages/Today'
import { Upcoming } from './pages/Upcoming'

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/today" replace />} />
          <Route path="today" element={<Today />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="upcoming" element={<Upcoming />} />
          <Route path="lists" element={<Lists />} />
          <Route path="lists/:listId" element={<ListPage />} />
          <Route path="tags/:tag" element={<TagPage />} />
          <Route path="focus" element={<Focus />} />
          <Route path="insights" element={<Insights />} />
          <Route path="settings" element={<Settings />} />
          <Route path="more" element={<More />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
