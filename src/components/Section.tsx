import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { type ReactNode, useState } from 'react'

/** A titled group of tasks. Optionally collapsible (e.g. "Done today"). */
export function Section({
  title,
  count,
  action,
  collapsible,
  defaultOpen = true,
  tone,
  children,
}: {
  title: ReactNode
  count?: number
  action?: ReactNode
  collapsible?: boolean
  defaultOpen?: boolean
  tone?: 'danger'
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const heading = (
    <>
      {collapsible && (
        <ChevronRight className={clsx('size-4 transition-transform', open && 'rotate-90')} />
      )}
      <span>{title}</span>
      {count !== undefined && <span className="font-normal text-faint">{count}</span>}
    </>
  )

  return (
    <section className="mb-8">
      <div
        className={clsx(
          'mb-2.5 flex items-center justify-between px-1 text-sm font-semibold',
          tone === 'danger' && 'text-rose-600 dark:text-rose-300',
        )}
      >
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="-ml-1 flex items-center gap-1.5 rounded px-1"
          >
            {heading}
          </button>
        ) : (
          <h2 className="flex items-center gap-2">{heading}</h2>
        )}
        {action}
      </div>
      {open && children}
    </section>
  )
}
