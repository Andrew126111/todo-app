import clsx from 'clsx'
import { Rows3 } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { TaskList } from '../components/TaskItem'
import { allByDate, allByList } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { usePrefs } from '../lib/prefs'
import { plural } from '../lib/stats'
import { useToday } from '../lib/useToday'

/** Everything you haven't finished, on one page: grouped by when it's due, or by list. */
export function AllTasks() {
  const { tasks, lists, sections, loaded } = useData()
  const today = useToday()
  const [prefs, setPrefs] = usePrefs()
  const byList = prefs.allGroup === 'list'
  const groups = byList ? allByList(tasks, lists, sections) : allByDate(tasks, today)
  const total = groups.reduce((n, g) => n + g.tasks.length, 0)

  return (
    <Page title="All tasks" subtitle={loaded ? `${plural(total, 'open task')}, everywhere.` : undefined}>
      <div role="radiogroup" aria-label="Group by" className="mb-6 flex w-fit gap-0.5 rounded-xl bg-sunken p-0.5">
        {(
          [
            ['date', 'By date'],
            ['list', 'By list'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={prefs.allGroup === value}
            onClick={() => setPrefs({ allGroup: value })}
            className={clsx(
              'rounded-lg px-3.5 py-1.5 text-sm',
              prefs.allGroup === value ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {loaded && total === 0 ? (
        <EmptyState icon={Rows3} title="Nothing left to do">
          Every task is done. Add one with the + button.
        </EmptyState>
      ) : (
        groups.map((group) => (
          <Section
            key={group.key}
            tone={group.key === 'overdue' ? 'danger' : undefined}
            count={group.tasks.length}
            title={
              group.parent ? (
                <>
                  <span className="font-normal text-muted">{group.parent} › </span>
                  {group.label}
                </>
              ) : (
                group.label
              )
            }
          >
            <TaskList tasks={group.tasks} hideList={byList} hideDate={!byList && group.key === 'today'} />
          </Section>
        ))
      )}
    </Page>
  )
}
