import { ChartNoAxesColumn } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function Insights() {
  return (
    <>
      <PageHeader title="Insights" subtitle="Patterns from how you actually work." />
      <EmptyState icon={ChartNoAxesColumn} title="Not enough data yet">
        Your history is recorded from day one. Insights appear once there's enough to say something
        real.
      </EmptyState>
    </>
  )
}
