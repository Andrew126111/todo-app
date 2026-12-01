/**
 * The current local hour. In development you can preview other times of day with
 * localStorage.setItem('debug-hour', '21') (remove it to go back). Ignored in production.
 */
export function currentHour(): number {
  if (import.meta.env.DEV) {
    const debug = Number(localStorage.getItem('debug-hour'))
    if (localStorage.getItem('debug-hour') !== null && debug >= 0 && debug < 24) return debug
  }
  return new Date().getHours()
}
