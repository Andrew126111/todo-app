import { Sun } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { formatShortDate, fromISODate } from '../lib/dates'
import { useToday } from '../lib/useToday'

export function Today() {
  const today = useToday()
  return (
    <>
      <PageHeader title="Today" subtitle={formatShortDate(fromISODate(today))} />
      <EmptyState icon={Sun} title="Nothing planned for today">
        Tasks due today and anything overdue will show up here.
      </EmptyState>
    </>
  )
}
