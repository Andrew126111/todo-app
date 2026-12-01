import clsx from 'clsx'
import { Check } from 'lucide-react'
import type { Priority } from '../db/types'
import { PRIORITY_STYLES } from '../lib/colors'

/** Round task checkbox. The ring color shows priority. */
export function Checkbox({
  checked,
  priority,
  onToggle,
  label,
  small,
}: {
  checked: boolean
  priority: Priority
  onToggle: () => void
  label: string
  small?: boolean
}) {
  const style = PRIORITY_STYLES[priority]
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
      className="-m-2 shrink-0 p-2"
    >
      <span
        className={clsx(
          'flex items-center justify-center rounded-full border-[1.5px] transition-colors',
          small ? 'size-4' : 'size-5',
          checked
            ? clsx(style.fill, 'animate-[check-pop_220ms_ease-out] border-transparent')
            : clsx(style.ring, 'hover:bg-sunken'),
        )}
      >
        {checked && <Check className={clsx('text-white', small ? 'size-2.5' : 'size-3')} strokeWidth={3.5} />}
      </span>
    </button>
  )
}
