import { useEffect, useState } from 'react'

/** The current local hour (0-23), refreshed every few minutes. */
export function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours())
  useEffect(() => {
    const id = setInterval(() => setHour(new Date().getHours()), 5 * 60_000)
    return () => clearInterval(id)
  }, [])
  return hour
}
