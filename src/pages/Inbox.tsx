import { Inbox as InboxIcon } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function Inbox() {
  return (
    <>
      <PageHeader title="Inbox" subtitle="New tasks land here until you sort them." />
      <EmptyState icon={InboxIcon} title="Inbox zero">
        Anything you add without a date or list will wait here.
      </EmptyState>
    </>
  )
}
