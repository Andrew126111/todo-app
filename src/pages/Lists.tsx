import { List } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function Lists() {
  return (
    <>
      <PageHeader title="Lists" />
      <EmptyState icon={List} title="No lists yet">
        Group tasks into lists like School, Work and Personal.
      </EmptyState>
    </>
  )
}
