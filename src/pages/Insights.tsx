import { ChartNoAxesColumn } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function Insights() {
  return (
    <Page title="Insights" subtitle="Patterns from how you actually work.">
      <EmptyState icon={ChartNoAxesColumn} title="Not enough data yet">
        Your history is recorded from day one. Insights appear once there's enough to say something
        real.
      </EmptyState>
    </Page>
  )
}
