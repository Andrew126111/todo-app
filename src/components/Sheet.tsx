import { type ReactNode, useEffect, useRef } from 'react'

/**
 * Modal panel: a bottom sheet on phones, a centered dialog on larger screens.
 * Uses the native <dialog> element, so focus trapping and Escape work for free.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Clicking the dimmed backdrop (the dialog element itself) closes it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={[
        'm-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-surface text-text shadow-2xl',
        'pb-[env(safe-area-inset-bottom)] open:animate-[sheet-up_200ms_ease-out]',
        'backdrop:bg-black/40 backdrop:animate-[fade-in_200ms_ease-out]',
        'md:m-auto md:max-h-[85vh] md:max-w-xl md:rounded-2xl',
      ].join(' ')}
    >
      {open && children}
    </dialog>
  )
}
