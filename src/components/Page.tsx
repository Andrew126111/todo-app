import clsx from 'clsx'
import type { ReactNode } from 'react'
import { usePrefs } from '../lib/prefs'
import { Pip } from './Pip'
import { SkyHeader } from './Sky'

/**
 * Every screen: a time-of-day sky with the title, and a content sheet that overlaps it.
 * `aside` adds a side column on wide screens (it moves below the content on smaller ones).
 */
export function Page({
  title,
  subtitle,
  eyebrow,
  action,
  hero,
  aside,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  eyebrow?: ReactNode
  action?: ReactNode
  hero?: boolean
  aside?: ReactNode
  children: ReactNode
}) {
  const [{ pip }] = usePrefs()
  return (
    <>
      <SkyHeader title={title} subtitle={subtitle} eyebrow={eyebrow} action={action} size={hero ? 'hero' : 'compact'} />
      <div className="relative -mt-7 rounded-t-[28px] bg-bg dark:bg-transparent">
        {pip && <Pip />}
        <div
          className={clsx(
            'mx-auto max-w-5xl px-5 pt-6 pb-32 md:px-10 md:pb-16',
            aside && 'lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-8',
          )}
        >
          <div className="min-w-0">{children}</div>
          {aside && <aside className="mt-10 flex flex-col gap-4 lg:mt-0">{aside}</aside>}
        </div>
      </div>
    </>
  )
}

/** A button that sits on the sky (translucent, uses the sky's text color). */
export function SkyButton({
  onClick,
  children,
  label,
  tour,
}: {
  onClick: () => void
  children: ReactNode
  label?: string
  /** Lets the guided tour point at this button. */
  tour?: string
}) {
  return (
    <button
      type="button"
      data-tour={tour}
      onClick={onClick}
      aria-label={label}
      className="flex items-center gap-1.5 rounded-xl bg-white/35 px-3 py-2 text-sm font-medium text-sky-ink backdrop-blur-sm hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/15"
    >
      {children}
    </button>
  )
}
