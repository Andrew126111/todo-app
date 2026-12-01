import clsx from 'clsx'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '../components/PageHeader'
import { type ThemePreference, useTheme } from '../lib/theme'

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function Settings() {
  const { preference, setPreference } = useTheme()

  return (
    <>
      <PageHeader title="Settings" />

      <Section title="Appearance">
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-3 gap-1 rounded-xl bg-sunken p-1"
        >
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const selected = preference === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPreference(value)}
                className={clsx(
                  'flex items-center justify-center gap-2 rounded-lg py-2 text-sm',
                  selected ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            )
          })}
        </div>
      </Section>

      <Section title="Your data">
        <p className="text-sm text-muted">
          Tasks are saved on this device for now. Syncing between your phone and computer comes once
          accounts are set up.
        </p>
      </Section>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-[11px] font-semibold tracking-wider text-faint uppercase">{title}</h2>
      {children}
    </section>
  )
}
