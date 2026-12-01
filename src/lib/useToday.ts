import { useEffect, useState } from 'react'
import { addDays, fromISODate, todayISO } from './dates'

/** Today's local date (YYYY-MM-DD). Updates at midnight and when the tab becomes visible again. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayISO())

  useEffect(() => {
    const refresh = () => setToday(todayISO())
    const msUntilMidnight = addDays(fromISODate(today), 1).getTime() - Date.now()
    const timer = setTimeout(refresh, Math.max(msUntilMidnight, 0) + 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [today])

  return today
}
