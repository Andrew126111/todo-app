import clsx from 'clsx'
import { Check } from 'lucide-react'
import type { Priority } from '../db/types'

/** Rounded-square checkbox that fills with the time-of-day accent color. */
export function Checkbox({
  checked,
  onToggle,
  label,
  small,
  burst,
}: {
  checked: boolean
  /** Kept for callers; priority is shown as a tag on the row instead. */
  priority?: Priority
  onToggle: () => void
  label: string
  small?: boolean
  /** Just ticked: a ring bursts out from the box. */
  burst?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      // Larger invisible hit area for fingers.
      className="group/check relative -m-2 shrink-0 p-2"
    >
      {burst && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 m-auto size-[19px] animate-[check-burst_500ms_ease-out_forwards] rounded-full bg-accent"
        />
      )}
      <span
        className={clsx(
          'relative flex items-center justify-center border-[1.5px] transition-all duration-200',
          small ? 'size-4 rounded-[5px]' : 'size-[19px] rounded-[7px]',
          checked
            ? 'animate-[check-pop_260ms_ease-out] border-transparent bg-accent'
            : 'border-faint group-hover/check:border-accent group-hover/check:bg-accent-soft',
        )}
      >
        <Check
          className={clsx(
            'text-accent-text transition-opacity',
            small ? 'size-2.5' : 'size-3',
            checked ? 'opacity-100' : 'opacity-0 group-hover/check:opacity-60 group-hover/check:text-accent',
          )}
          strokeWidth={3.5}
        />
      </span>
    </button>
  )
}
