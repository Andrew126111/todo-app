import clsx from 'clsx'
import { ChevronRight, CloudSun, Download, UserRound, Monitor, Moon, Sparkles, Sun, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Page } from '../components/Page'
import { Link } from 'react-router'
import { saveName, useSyncStatus } from '../sync/sync'
import { deleteAll, exportAll } from '../lib/data'
import { type FontStyle, type PeakTime, usePrefs } from '../lib/prefs'
import { showToast } from '../lib/toast'
import { startTour } from '../lib/tour'
import { type ThemePreference, useTheme } from '../lib/theme'

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun; hint: string }[] = [
  { value: 'sky', label: 'Follow the sky', icon: CloudSun, hint: 'Colors change through the day, dark after 8 PM' },
  { value: 'system', label: 'System', icon: Monitor, hint: 'Dark when your device is dark' },
  { value: 'light', label: 'Light', icon: Sun, hint: 'Day colors, never dark' },
  { value: 'dark', label: 'Dark', icon: Moon, hint: 'The night look, all the time' },
]

const fontOptions: { value: FontStyle; label: string; display: string; weight: number; body: string }[] = [
  { value: 'soft', label: 'Soft', display: "'Fraunces Variable', serif", weight: 340, body: "'Plus Jakarta Sans Variable', sans-serif" },
  { value: 'modern', label: 'Modern', display: "'Bricolage Grotesque Variable', sans-serif", weight: 500, body: "'Plus Jakarta Sans Variable', sans-serif" },
  { value: 'rounded', label: 'Rounded', display: "'Nunito Variable', sans-serif", weight: 700, body: "'Nunito Variable', sans-serif" },
  { value: 'classic', label: 'Classic', display: "'Instrument Serif', serif", weight: 400, body: 'system-ui, sans-serif' },
]

export function Settings() {
  const { preference, setPreference } = useTheme()
  const [prefs, setPrefs] = usePrefs()

  return (
    <Page title="Settings">
      <Section title="You">
        <div data-tour="settings" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <NameRow key={prefs.name} />
          <Toggle
            label="Change the greeting each day"
            description="Off: always “Good morning”, “Good afternoon” or “Good evening”."
            checked={prefs.varyGreeting}
            onChange={(varyGreeting) => setPrefs({ varyGreeting })}
          />
          <Row label="Tour" description="A quick look at everything Doable can do.">
            <button
              type="button"
              onClick={startTour}
              className="flex items-center gap-1.5 rounded-lg bg-sunken px-3 py-1.5 text-sm font-medium hover:text-accent"
            >
              <Sparkles className="size-4" />
              Show me around
            </button>
          </Row>
        </div>
      </Section>

      <Section title="Appearance">
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-2 gap-1 rounded-2xl bg-sunken p-1 sm:grid-cols-4"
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
                title={themeOptions.find((o) => o.value === value)?.hint}
                className={clsx(
                  'flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-sm',
                  selected ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-text',
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            )
          })}
        </div>
        <p className="mt-2 px-1 text-xs text-muted">
          {themeOptions.find((o) => o.value === preference)?.hint}
        </p>
        <p className="mt-5 mb-2 px-1 text-sm font-medium">Font</p>
        <div role="radiogroup" aria-label="Font" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {fontOptions.map(({ value, label, display, weight, body }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={prefs.font === value}
              onClick={() => setPrefs({ font: value })}
              className={clsx(
                'flex flex-col items-start rounded-xl border px-3.5 py-3 text-left',
                prefs.font === value ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-faint',
              )}
            >
              <span className="text-2xl leading-tight" style={{ fontFamily: display, fontWeight: weight }}>
                Doable
              </span>
              <span className="mt-0.5 text-xs text-muted" style={{ fontFamily: body }}>
                {label}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <Toggle
            label="Larger text"
            description="Makes text and buttons bigger everywhere in the app."
            checked={prefs.largeText}
            onChange={(largeText) => setPrefs({ largeText })}
          />
          <Toggle
            label="Pip the bird"
            description="A little bird on each page. Tap it for a kind word."
            checked={prefs.pip}
            onChange={(pip) => setPrefs({ pip })}
          />
          <Toggle
            label="Sound when you finish a task"
            description="A little pop and ding. It climbs higher when you finish a few in a row."
            checked={prefs.doneSound}
            onChange={(doneSound) => setPrefs({ doneSound })}
          />
        </div>
      </Section>

      <Section title="Daily routine">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <Toggle
            label="Plan my day each morning"
            description="Opens the first time you use the app each day, until your wrap-up time."
            checked={prefs.morningPlan}
            onChange={(morningPlan) => setPrefs({ morningPlan })}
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

      <Section title="Planning">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <Row label="Best time to work" description="A starting point for “Plan my day”. Check-ins and focus ratings refine it.">
            <select
              value={prefs.peakTime ?? ''}
              onChange={(e) => setPrefs({ peakTime: (e.target.value || null) as PeakTime | null })}
              aria-label="Best time to work"
              className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
            >
              <option value="">Not sure</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
            </select>
          </Row>
          <Row label="My day usually ends" description="Used for “time left today”.">
            <select
              value={prefs.dayEndHour}
              onChange={(e) => setPrefs({ dayEndHour: Number(e.target.value) })}
              aria-label="Day ends at"
              className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
            >
              {[18, 19, 20, 21, 22, 23].map((h) => (
                <option key={h} value={h}>
                  {h - 12} PM
                </option>
              ))}
              <option value={24}>Midnight</option>
            </select>
          </Row>
          <Row label="Weekly review" description="The day the review is suggested.">
            <select
              value={prefs.reviewDay}
              onChange={(e) => setPrefs({ reviewDay: Number(e.target.value) })}
              aria-label="Weekly review day"
              className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
            >
              {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </Row>
        </div>
      </Section>

      <Section title="Focus">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          <Toggle
            label="Questions after a session"
            description="3 quick taps: how focused, the length, and progress. Helps suggest session lengths."
            checked={prefs.focusFeedback}
            onChange={(focusFeedback) => setPrefs({ focusFeedback })}
          />
          <Toggle
            label="Chime when time is up"
            description="A soft two-note sound."
            checked={prefs.focusSound}
            onChange={(focusSound) => setPrefs({ focusSound })}
          />
          <Toggle
            label="Breaks between rounds"
            description="Pomodoro-style: a short break after each finished session, and a long one every few rounds."
            checked={prefs.breaks}
            onChange={(breaks) => setPrefs({ breaks })}
          />
          {prefs.breaks && (
            <>
              <Row label="Short break" description="After each finished session.">
                <MinutesSelect
                  value={prefs.breakMinutes}
                  options={[3, 5, 10, 15]}
                  label="Short break length"
                  onChange={(breakMinutes) => setPrefs({ breakMinutes })}
                />
              </Row>
              <Row label="Long break" description="A longer rest after a few rounds in a row.">
                <MinutesSelect
                  value={prefs.longBreakMinutes}
                  options={[10, 15, 20, 30]}
                  label="Long break length"
                  onChange={(longBreakMinutes) => setPrefs({ longBreakMinutes })}
                />
              </Row>
              <Row label="Long break every" description="How many rounds before a long break.">
                <select
                  value={prefs.longBreakEvery}
                  onChange={(e) => setPrefs({ longBreakEvery: Number(e.target.value) })}
                  aria-label="Rounds before a long break"
                  className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} rounds
                    </option>
                  ))}
                </select>
              </Row>
            </>
          )}
        </div>
      </Section>

      <Section title="Account">
        <AccountLink />
      </Section>

      <Section title="Privacy and your data">
        <PrivacyCard />
      </Section>
    </Page>
  )
}

function PrivacyCard() {
  const [prefs, setPrefs] = usePrefs()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      <div className="px-4 py-3 text-xs text-muted">
        Everything stays on this device unless you turn on Sync, and then only in your own private account.
        Nothing is sent to an AI service. The app keeps a history of changes to your tasks (added, moved,
        finished), your focus sessions and energy check-ins, to power Insights and suggestions.
      </div>
      <Toggle
        label="Patterns and suggestions"
        description="Show patterns on Insights. History is still kept, so they come back if you turn this on again."
        checked={prefs.insights}
        onChange={(insights) => setPrefs({ insights })}
      />
      <Toggle
        label="Energy check-ins"
        description="Ask about your energy in the morning plan and on Today."
        checked={prefs.energyCheckin}
        onChange={(energyCheckin) => setPrefs({ energyCheckin })}
      />
      <Row label="Export everything" description="Download all your tasks, lists, history and settings as a JSON file.">
        <button
          type="button"
          onClick={() => void exportAll()}
          className="flex items-center gap-1.5 rounded-lg bg-sunken px-3 py-1.5 text-sm hover:text-accent"
        >
          <Download className="size-4" />
          Export
        </button>
      </Row>
      <div className="px-4 py-3">
        {!confirming ? (
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Delete all data</span>
              <span className="block text-xs text-muted">Tasks, lists, history, focus sessions and templates.</span>
            </span>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-red-500 hover:bg-red-500/10"
            >
              <Trash2 className="size-4" />
              Delete…
            </button>
          </div>
        ) : (
          <div role="alertdialog" aria-label="Confirm deleting all data" className="rounded-lg bg-red-500/10 p-3">
            <p className="text-sm font-medium text-red-600 dark:text-red-300">Delete everything for good?</p>
            <p className="mt-1 text-xs text-muted">
              This removes all your tasks, lists, history, focus sessions and templates from this device
              {' '}and, if you're signed in, from your account on every device. It can't be undone. Export first if
              you might want it back.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-sunken"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    await deleteAll()
                    showToast('All data deleted')
                    setConfirming(false)
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Something went wrong')
                  } finally {
                    setBusy(false)
                  }
                }}
                className="rounded-lg bg-red-500 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? 'Deleting…' : 'Delete everything'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function AccountLink() {
  const status = useSyncStatus()
  const signedIn = status.configured && status.state !== 'signed-out'
  return (
    <Link
      to="/account"
      className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 hover:border-accent/40"
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft text-accent">
        <UserRound className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{signedIn ? status.email : 'Sign in to sync'}</span>
        <span className="block text-xs text-muted">
          {signedIn ? 'Syncing across your devices' : 'Optional: keep tasks the same on all your devices'}
        </span>
      </span>
      <ChevronRight className="size-4 text-faint" />
    </Link>
  )
}

function MinutesSelect({
  value,
  options,
  label,
  onChange,
}: {
  value: number
  options: number[]
  label: string
  onChange: (minutes: number) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className="rounded-lg bg-sunken px-2 py-1 text-sm outline-none"
    >
      {[...new Set([...options, value])]
        .sort((a, b) => a - b)
        .map((m) => (
          <option key={m} value={m}>
            {m} min
          </option>
        ))}
    </select>
  )
}

/** Your name, for the greeting on Today. Saves when you press Enter or leave the box. */
function NameRow() {
  const [prefs] = usePrefs()
  const status = useSyncStatus()
  const [draft, setDraft] = useState(prefs.name)
  const signedIn = status.configured && status.state !== 'signed-out'

  async function save() {
    if (draft.trim() === prefs.name) return
    try {
      await saveName(draft)
      showToast(draft.trim() ? `Hi, ${draft.trim().split(/\s+/)[0]}!` : 'Name removed')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Couldn’t save your name')
    }
  }

  return (
    <label className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Your name</span>
        <span className="block text-xs text-muted">
          For the greeting on Today.{signedIn ? ' Saved to your account, so every device uses it.' : ''}
        </span>
      </span>
      <input
        value={draft}
        maxLength={40}
        autoComplete="given-name"
        placeholder="What should we call you?"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="rounded-lg bg-sunken px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent/40 sm:w-56"
      />
    </label>
  )
}

function Row({ label, description, children }: { label: string; description: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted">{description}</span>
      </span>
      <div className="shrink-0">{children}</div>
    </div>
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
