import clsx from 'clsx'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '../components/PageHeader'
import { usePrefs } from '../lib/prefs'
import { type ThemePreference, useTheme } from '../lib/theme'

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function Settings() {
  const { preference, setPreference } = useTheme()
  const [prefs, setPrefs] = usePrefs()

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

      <Section title="Daily routine">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <Toggle
            label="Morning plan"
            description="Opens the first time you use the app each day, until your wrap-up time."
            checked={prefs.morningPlan}
            onChange={(morningPlan) => setPrefs({ morningPlan })}
          />
          <Toggle
            label="Energy check-in"
            description="Ask how your energy is during the morning plan."
            checked={prefs.energyCheckin}
            onChange={(energyCheckin) => setPrefs({ energyCheckin })}
          />
          <Toggle
            label="Evening wrap-up"
            description="Suggests wrapping up your day in the evening."
            checked={prefs.eveningWrap}
            onChange={(eveningWrap) => setPrefs({ eveningWrap })}
          >
            {prefs.eveningWrap && (
              <select
                value={prefs.eveningHour}
                onChange={(e) => setPrefs({ eveningHour: Number(e.target.value) })}
                aria-label="Evening wrap-up time"
                className="mt-2 rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
              >
                {[16, 17, 18, 19, 20, 21, 22].map((h) => (
                  <option key={h} value={h}>
                    From {h - 12} PM
                  </option>
                ))}
              </select>
            )}
          </Toggle>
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

function Toggle({
  label,
  description,
  checked,
  onChange,
  children,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
  children?: ReactNode
}) {
  return (
    <div className="px-4 py-3">
      <label className="flex cursor-pointer items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{label}</span>
          <span className="block text-xs text-muted">{description}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={clsx(
            'relative h-6 w-10 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50',
            checked ? 'bg-accent' : 'bg-line',
          )}
        >
          <span
            className={clsx(
              'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
              checked && 'translate-x-4',
            )}
          />
        </span>
      </label>
      {children}
    </div>
  )
}
