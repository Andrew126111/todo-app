import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-accent-soft">
        <Icon className="size-5 text-accent" />
      </div>
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-xs text-sm text-muted">{children}</p>}
    </div>
  )
}
