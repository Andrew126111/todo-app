import { ChevronRight, Hash } from 'lucide-react'
import { Link } from 'react-router'
import { NewListForm } from '../components/NewListForm'
import { PageHeader } from '../components/PageHeader'
import { allTags, countOpenByList } from '../db/selectors'
import { useData } from '../hooks/DataContext'
import { colorHex } from '../lib/colors'

/** Overview of lists and tags (mainly for phones, where there's no sidebar). */
export function Lists() {
  const { tasks, lists } = useData()
  const counts = countOpenByList(tasks)
  const tags = allTags(tasks)

  return (
    <>
      <PageHeader title="Lists" />
      <ul className="mb-8 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {lists.map((list) => (
          <li key={list.id}>
            <Link to={`/lists/${list.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-sunken">
              <span className="size-3 rounded-full" style={{ backgroundColor: colorHex(list.color) }} />
              <span className="flex-1">{list.name}</span>
              <span className="text-sm text-faint">{counts.get(list.id) ?? ''}</span>
              <ChevronRight className="size-4 text-faint" />
            </Link>
          </li>
        ))}
        <li>
          <NewListForm className="w-full px-4 py-3.5" />
        </li>
      </ul>

      {tags.length > 0 && (
        <>
          <h2 className="mb-3 text-[11px] font-semibold tracking-wider text-faint uppercase">Tags</h2>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Link
                key={tag}
                to={`/tags/${encodeURIComponent(tag)}`}
                className="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-sm text-accent"
              >
                <Hash className="size-3.5" />
                {tag}
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  )
}
