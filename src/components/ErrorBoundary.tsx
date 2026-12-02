import { Component, type ReactNode } from 'react'

/**
 * If a screen crashes, show a calm message with a way out instead of a blank page.
 * Your data is safe either way: it lives in the browser's database, not in the screen.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('Screen crashed', error)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-6 py-20 text-center">
        <p className="font-display text-3xl">Something went wrong</p>
        <p className="mt-2 max-w-sm text-sm text-muted">
          This screen hit a problem. Your tasks are safe. Reloading usually fixes it.
        </p>
        <p className="mt-3 max-w-sm truncate text-xs text-faint">{this.state.error.message}</p>
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={() => location.reload()}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text"
          >
            Reload
          </button>
          <a href={import.meta.env.BASE_URL + 'today'} className="rounded-xl bg-sunken px-4 py-2 text-sm">
            Go to Today
          </a>
        </div>
      </div>
    )
  }
}
