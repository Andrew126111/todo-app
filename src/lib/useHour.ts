import { useEffect, useState } from 'react'
import { currentHour } from './clockHour'

/** The current local hour (0-23), refreshed every minute. */
export function useHour(): number {
  const [hour, setHour] = useState(currentHour)
  useEffect(() => {
    const id = setInterval(() => setHour(currentHour()), 60_000)
    return () => clearInterval(id)
  }, [])
  return hour
}
