import clsx from 'clsx'
import { type ReactNode, useEffect, useRef } from 'react'

/**
 * Modal panel: a bottom sheet on phones, a dialog on larger screens
 * (centered, or near the top for quick capture).
 * Uses the native <dialog> element, so focus trapping and Escape work for free.
 */
export function Sheet({
  open,
  onClose,
  label,
  position = 'center',
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  position?: 'center' | 'top'
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const openRef = useRef(open)

  useEffect(() => {
    openRef.current = open
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // showModal focuses the first button; move focus to the field marked data-autofocus instead.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Only report closes the browser started (not ones caused by `open` turning false).
      onClose={() => openRef.current && onClose()}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Clicking the dimmed backdrop (the dialog element itself) closes it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={clsx(
        'm-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-surface text-text shadow-2xl',
        'pb-[env(safe-area-inset-bottom)] open:animate-[sheet-up_200ms_ease-out]',
        'backdrop:bg-black/40 backdrop:animate-[fade-in_200ms_ease-out]',
        'md:mx-auto md:max-h-[85vh] md:max-w-xl md:rounded-2xl',
        position === 'top' ? 'md:mt-[12vh] md:mb-auto' : 'md:my-auto',
      )}
    >
      {open && children}
    </dialog>
  )
}
