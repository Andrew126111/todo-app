import { Search as SearchIcon, X } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { TaskList } from '../components/TaskItem'
import { searchTasks } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { plural } from '../lib/stats'

/** Find any task: by its words, notes, #tag, or list name. */
export function Search() {
  const { tasks, lists } = useData()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const includeDone = params.get('done') === '1'
  const results = searchTasks(tasks, lists, query, { includeDone })

  function update(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )
  }

  return (
    <Page title="Search">
      <label data-tour="search" className="mb-3 flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 focus-within:ring-2 focus-within:ring-accent/40 dark:bg-surface/70">
        <SearchIcon className="size-5 text-faint" />
        <input
          type="search"
          value={query}
          autoFocus
          enterKeyHint="search"
          onChange={(e) => update({ q: e.target.value || null })}
          placeholder="Search tasks, notes, #tags, lists"
          aria-label="Search tasks"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => update({ q: null })}
            aria-label="Clear search"
            className="rounded-full p-1 text-faint hover:bg-sunken hover:text-text"
          >
            <X className="size-4" />
          </button>
        )}
      </label>

      <div className="mb-5 flex items-center justify-between px-1 text-sm">
        <span className="text-muted" aria-live="polite">
          {query.trim() ? plural(results.length, 'result') : ''}
        </span>
        <label className="flex items-center gap-2 text-muted">
          <input
            type="checkbox"
            checked={includeDone}
            onChange={(e) => update({ done: e.target.checked ? '1' : null })}
            className="size-4 accent-[var(--app-accent)]"
          />
          Include done
        </label>
      </div>

      {query.trim() ? (
        results.length ? (
          <TaskList tasks={results} />
        ) : (
          <EmptyState icon={SearchIcon} title="Nothing matches">
            {includeDone ? 'Try fewer or different words.' : 'Try different words, or include done tasks.'}
          </EmptyState>
        )
      ) : (
        <p className="px-1 text-sm text-muted">
          Every word you type has to match. Try a #tag or a list name to narrow things down.
        </p>
      )}
    </Page>
  )
}
