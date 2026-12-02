import { Cloud, Laptop, ShieldCheck, Smartphone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Page } from '../components/Page'
import { SyncCard } from '../components/SyncCard'
import { useSyncStatus } from '../sync/sync'

/** Signing in: optional, and only for keeping your tasks in sync across devices. */
export function Account() {
  const status = useSyncStatus()
  const signedIn = status.configured && status.state !== 'signed-out'

  return (
    <Page title="Account" subtitle={signedIn ? 'Signed in and syncing.' : 'Optional. The app works fully without one.'}>
      <div className="mx-auto max-w-lg">
        {!signedIn && (
          <ul className="mb-6 flex flex-col gap-3">
            <Point icon={<Smartphone className="size-4" />}>
              <strong className="font-medium">Same tasks everywhere.</strong> Add on your phone, see it on your laptop.
            </Point>
            <Point icon={<Cloud className="size-4" />}>
              <strong className="font-medium">A backup.</strong> Lose or reset a device and your tasks are still there.
            </Point>
            <Point icon={<ShieldCheck className="size-4" />}>
              <strong className="font-medium">Private.</strong> Only you can see your tasks. Nothing is shared or sold.
            </Point>
            <Point icon={<Laptop className="size-4" />}>
              <strong className="font-medium">Keeps what you have.</strong> Tasks already on this device move into your
              account when you sign in.
            </Point>
          </ul>
        )}
        <SyncCard />
      </div>
    </Page>
  )
}

function Point({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-sm">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        {icon}
      </span>
      <span className="text-muted">{children}</span>
    </li>
  )
}
