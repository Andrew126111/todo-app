import { Timer } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function Focus() {
  return (
    <Page title="Focus" subtitle="Work on one task at a time.">
      <EmptyState icon={Timer} title="Focus mode is coming">
        Pick a task, start a timer, and the app learns how long you focus best.
      </EmptyState>
    </Page>
  )
}
