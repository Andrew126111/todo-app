import { X } from 'lucide-react'
import { dismissToast, useToast } from '../lib/toast'

export function Toaster() {
  const toast = useToast()
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 md:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex animate-[toast-in_180ms_ease-out] items-center gap-3 rounded-xl bg-text py-2.5 pr-2 pl-4 text-sm text-bg shadow-lg"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="rounded-md px-2 py-1 font-semibold text-[#aeb5ff] hover:bg-white/10 dark:text-[#3d47b8] dark:hover:bg-black/5"
              onClick={async () => {
                dismissToast()
                await toast.action!.run()
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            className="rounded-md p-1 opacity-60 hover:opacity-100"
            onClick={dismissToast}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
